const sequelize = require("../config/database");
const Dts = require("../models/dts");
const Channel = require("../models/channel");
const Zone = require("../models/zone");

/**
 * Bulk "Load Configuration" from the FRCM Excel formats.
 *
 * Channels sheet: ChannelId, Name, Length, CorrectionLength, ScanPeriod, Enabled, NumberOfZones
 * Zones sheet:    ChannelId, ZoneId, Name, Start, End, MaxTemp, MinTemp, PreAlarm, RateOfRise,
 *                 Enabled, Deviation, MaxEnable, MinEnable, RoREnable, DeviationEnable,
 *                 PreAlarmEnable, AssignedRelay
 *
 * Rows are matched by number, because the modbus readers use these numbers to map
 * data from the physical DTS:
 *  - ChannelId  -> Channel.channelNumber within the selected DTS
 *  - ZoneId     -> Zone.zoneNumber within that channel
 * A matching number updates the existing record, a new number creates it.
 * Nothing is deleted. Disabled rows are skipped by the frontend before sending.
 *
 * The only rules that block an import are the count limits configured on the
 * DTS (channelCount, totalZoneCount) and on each Channel (zoneCount).
 * Values the database cannot store (empty name, non-numeric length, ...) are
 * also reported, because they would otherwise fail on insert.
 */

const normalizeName = (value) =>
  value === undefined || value === null ? "" : String(value).trim();

const toNumber = (value) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
};

const toBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (value === undefined || value === null) return null;
  const text = String(value).trim().toLowerCase();
  if (text === "") return null;
  if (["yes", "y", "true", "1", "enable", "enabled", "on"].includes(text)) {
    return true;
  }
  if (["no", "n", "false", "0", "disable", "disabled", "off"].includes(text)) {
    return false;
  }
  return null;
};

const isPositiveInteger = (n) => n !== null && !Number.isNaN(n) && Number.isInteger(n) && n >= 1;

class ImportValidationError extends Error {
  constructor(errors) {
    super("Configuration not applied. Please fix the errors and try again.");
    this.errors = errors;
  }
}

async function importChannels({ deviceId, channels }) {
  if (!deviceId) throw new Error("DTS is required");
  if (!Array.isArray(channels) || channels.length === 0) {
    throw new Error("No enabled channel rows found in the Excel sheet");
  }

  const dts = await Dts.findByPk(deviceId);
  if (!dts || dts.isDeleted) throw new Error("DTS not found");

  const errors = [];
  const rows = [];
  const seenIds = new Set();

  channels.forEach((raw, index) => {
    const rowLabel = `Row ${raw.rowNumber || index + 2}`;
    const channelNumber = toNumber(raw.channelNumber);
    const channelName = normalizeName(raw.channelName);
    const channelLength = toNumber(raw.channelLength);
    const zoneCount = toNumber(raw.zoneCount);

    if (!isPositiveInteger(channelNumber)) {
      errors.push(`${rowLabel}: ChannelId must be a whole number (1, 2, 3 ...)`);
      return;
    }
    const label = `${rowLabel} (ChannelId ${channelNumber})`;
    if (seenIds.has(channelNumber)) {
      errors.push(`${label}: ChannelId ${channelNumber} appears more than once in the sheet`);
      return;
    }
    seenIds.add(channelNumber);

    if (!channelName) errors.push(`${label}: Name is empty`);
    if (channelLength === null || Number.isNaN(channelLength)) {
      errors.push(`${label}: Length must be a number`);
    }
    if (zoneCount === null || Number.isNaN(zoneCount) || !Number.isInteger(zoneCount)) {
      errors.push(`${label}: NumberOfZones must be a whole number`);
    }

    rows.push({ label, channelNumber, channelName, channelLength, zoneCount });
  });

  if (errors.length > 0) throw new ImportValidationError(errors);

  const existingChannels = await Channel.findAll({
    where: { deviceId, isDeleted: false },
  });
  const existingByNumber = new Map(existingChannels.map((ch) => [ch.channelNumber, ch]));

  // ---- Count limits from the DTS configuration ----
  rows.forEach((row) => {
    if (row.channelNumber > dts.channelCount) {
      errors.push(
        `${row.label}: DTS '${dts.dtsName}' has only ${dts.channelCount} channel(s), ` +
          `ChannelId ${row.channelNumber} is not available`
      );
    }
  });

  const newRows = rows.filter((r) => !existingByNumber.has(r.channelNumber));
  const finalChannelCount = existingChannels.length + newRows.length;
  if (finalChannelCount > dts.channelCount) {
    errors.push(
      `DTS '${dts.dtsName}' allows ${dts.channelCount} channel(s). ` +
        `This import would result in ${finalChannelCount} channel(s) ` +
        `(${existingChannels.length} existing + ${newRows.length} new).`
    );
  }

  const importedZoneCount = new Map(rows.map((r) => [r.channelNumber, r.zoneCount]));
  let finalTotalZones = 0;
  existingChannels.forEach((ch) => {
    finalTotalZones += importedZoneCount.has(ch.channelNumber)
      ? importedZoneCount.get(ch.channelNumber)
      : ch.zoneCount;
  });
  newRows.forEach((r) => {
    finalTotalZones += r.zoneCount;
  });
  if (finalTotalZones > dts.totalZoneCount) {
    errors.push(
      `DTS '${dts.dtsName}' allows ${dts.totalZoneCount} zone(s) in total. ` +
        `The channels in this import would need ${finalTotalZones} zone(s).`
    );
  }

  // A channel cannot be reduced below the zones it already has
  for (const row of rows) {
    const existing = existingByNumber.get(row.channelNumber);
    if (!existing) continue;
    const zonesInChannel = await Zone.count({
      where: { channelId: existing.id, isDeleted: false },
    });
    if (zonesInChannel > row.zoneCount) {
      errors.push(
        `${row.label}: channel already has ${zonesInChannel} zone(s), ` +
          `NumberOfZones cannot be set to ${row.zoneCount}`
      );
    }
  }

  if (errors.length > 0) throw new ImportValidationError(errors);

  // ---- Apply ----
  let created = 0;
  let updated = 0;
  await sequelize.transaction(async (transaction) => {
    for (const row of rows) {
      const data = {
        channelName: row.channelName,
        channelLength: row.channelLength,
        zoneCount: row.zoneCount,
      };
      const existing = existingByNumber.get(row.channelNumber);
      if (existing) {
        await existing.update(data, { transaction });
        updated++;
      } else {
        await Channel.create(
          { ...data, deviceId, channelNumber: row.channelNumber },
          { transaction }
        );
        created++;
      }
    }
  });

  return { created, updated };
}

// FRCM column -> Netra zone field (values and their enable flags)
const ALARM_FIELDS = [
  { enable: "maxTempEnable", value: "maxTempValue", enableCol: "MaxEnable", valueCol: "MaxTemp" },
  { enable: "minTempEnable", value: "minTempValue", enableCol: "MinEnable", valueCol: "MinTemp" },
  { enable: "tempRateEnable", value: "tempRateValue", enableCol: "RoREnable", valueCol: "RateOfRise" },
  { enable: "prealarmEnable", value: "prealarmValue", enableCol: "PreAlarmEnable", valueCol: "PreAlarm" },
  { enable: "deviationAlarmEnable", value: "deviationAlarmValue", enableCol: "DeviationEnable", valueCol: "Deviation" },
];

/** AssignedRelay: "None" / blank -> 0, otherwise the relay number */
const toRelay = (value) => {
  const text = normalizeName(value).toLowerCase();
  if (text === "" || text === "none" || text === "-") return 0;
  return toNumber(value);
};

async function importZones({ deviceId, zones }) {
  if (!deviceId) throw new Error("DTS is required");
  if (!Array.isArray(zones) || zones.length === 0) {
    throw new Error("No enabled zone rows found in the Excel sheet");
  }

  const dts = await Dts.findByPk(deviceId);
  if (!dts || dts.isDeleted) throw new Error("DTS not found");

  const channels = await Channel.findAll({
    where: { deviceId, isDeleted: false },
  });
  const channelByNumber = new Map(channels.map((ch) => [ch.channelNumber, ch]));

  const errors = [];
  const rowsByChannel = new Map(); // channel.id -> rows[]
  const seen = new Set();

  zones.forEach((raw, index) => {
    const rowLabel = `Row ${raw.rowNumber || index + 2}`;
    const channelNumber = toNumber(raw.channelNumber);
    const zoneNumber = toNumber(raw.zoneNumber);

    if (!isPositiveInteger(channelNumber)) {
      errors.push(`${rowLabel}: ChannelId must be a whole number (1, 2, 3 ...)`);
      return;
    }
    if (!isPositiveInteger(zoneNumber)) {
      errors.push(`${rowLabel} (Channel ${channelNumber}): ZoneId must be a whole number (1, 2, 3 ...)`);
      return;
    }
    const label = `${rowLabel} (Channel ${channelNumber} Zone ${zoneNumber})`;

    const channel = channelByNumber.get(channelNumber);
    if (!channel) {
      errors.push(
        `${label}: ChannelId ${channelNumber} does not exist in DTS '${dts.dtsName}'. ` +
          `Load the channel configuration first.`
      );
      return;
    }

    const key = `${channelNumber}|${zoneNumber}`;
    if (seen.has(key)) {
      errors.push(`${label}: appears more than once in the sheet`);
      return;
    }
    seen.add(key);

    const zoneName = normalizeName(raw.zoneName);
    const zoneStart = toNumber(raw.zoneStart);
    const zoneStop = toNumber(raw.zoneStop);
    const relay = toRelay(raw.relay);

    if (!zoneName) errors.push(`${label}: Name is empty`);
    if (zoneStart === null || Number.isNaN(zoneStart)) errors.push(`${label}: Start must be a number`);
    if (zoneStop === null || Number.isNaN(zoneStop)) errors.push(`${label}: End must be a number`);
    if (Number.isNaN(relay) || (relay !== null && !Number.isInteger(relay))) {
      errors.push(`${label}: AssignedRelay must be a whole number or None`);
    }

    const data = { zoneName, zoneStart, zoneStop, relay };

    ALARM_FIELDS.forEach(({ enable, value, enableCol, valueCol }) => {
      const numeric = toNumber(raw[value]);
      if (Number.isNaN(numeric)) {
        errors.push(`${label}: ${valueCol} must be a number`);
        return;
      }
      const explicitEnable = toBoolean(raw[enable]);
      // If the Enable column is blank, enable the alarm when a value is given
      const isEnabled = explicitEnable === null ? numeric !== null : explicitEnable;
      if (isEnabled && numeric === null) {
        errors.push(`${label}: ${enableCol} is TRUE but ${valueCol} is empty`);
      }
      data[enable] = isEnabled;
      data[value] = numeric;
    });

    if (!rowsByChannel.has(channel.id)) rowsByChannel.set(channel.id, []);
    rowsByChannel.get(channel.id).push({ label, zoneNumber, data });
  });

  if (errors.length > 0) throw new ImportValidationError(errors);

  // ---- Count limits: zones per channel (NumberOfZones on the channel) ----
  const existingZonesByChannel = new Map();
  for (const [chId, rows] of rowsByChannel.entries()) {
    const channel = channels.find((c) => c.id === chId);
    const existingZones = await Zone.findAll({
      where: { channelId: chId, isDeleted: false },
    });
    const existingByNumber = new Map(existingZones.map((z) => [z.zoneNumber, z]));
    existingZonesByChannel.set(chId, existingByNumber);

    rows.forEach((row) => {
      if (row.zoneNumber > channel.zoneCount) {
        errors.push(
          `${row.label}: channel '${channel.channelName}' has only ${channel.zoneCount} zone(s), ` +
            `ZoneId ${row.zoneNumber} is not available`
        );
      }
    });

    const newCount = rows.filter((r) => !existingByNumber.has(r.zoneNumber)).length;
    const finalCount = existingZones.length + newCount;
    if (finalCount > channel.zoneCount) {
      errors.push(
        `Channel '${channel.channelName}' allows ${channel.zoneCount} zone(s). ` +
          `This import would result in ${finalCount} zone(s) ` +
          `(${existingZones.length} existing + ${newCount} new).`
      );
    }
  }

  if (errors.length > 0) throw new ImportValidationError(errors);

  // ---- Apply ----
  let created = 0;
  let updated = 0;
  await sequelize.transaction(async (transaction) => {
    for (const [chId, rows] of rowsByChannel.entries()) {
      const existingByNumber = existingZonesByChannel.get(chId);
      for (const { zoneNumber, data } of rows) {
        const existing = existingByNumber.get(zoneNumber);
        if (existing) {
          await existing.update(data, { transaction });
          updated++;
        } else {
          await Zone.create(
            { ...data, subzoneCount: 0, channelId: chId, zoneNumber },
            { transaction }
          );
          created++;
        }
      }
    }
  });

  return { created, updated };
}

module.exports = {
  importChannels,
  importZones,
  ImportValidationError,
};
