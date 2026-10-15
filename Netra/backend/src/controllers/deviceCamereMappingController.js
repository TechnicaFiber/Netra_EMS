const { where } = require("sequelize");
const DeviceCameraMapping = require("../models/deviceCamereMapping");
const DeviceType = require("../models/deviceType");
const { Dts, HumiditySensor, SmokeSensor, Camera, Channel, Zone, Alarm, SmokeAlarm, HumidityAlarm } = require("../models");
const CameraPresets = require("../models/cameraPresets");
const { emitAlarmCameraPopup } = require("../socket/socketManager");
const { Op, col, literal, fn } = require("sequelize");
const { getCameraPresetForAlarmPosition, getCameraPresetForChannel } = require("../utils/cameraPopup");
const { controllCamera } = require("../camera/ptz");

async function createDeviceCameramapping(data) {
  try {
  const mapping = await DeviceCameraMapping.create(data)
  return mapping
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function listDeviceCameraMapping(data) {
  try {
   const listmapping = await DeviceCameraMapping.findAll({
      include: [
        {
          model: Dts,
          attributes: ["id", "dtsName"]
        },
        {
          model: Channel,
          attributes: ["id", "channelName"]
        },
        {
          model: HumiditySensor,
          attributes: ["id", "name"]
        },
        {
          model: SmokeSensor,
          attributes: ["id", "name"]
        },
        {
          model: Camera,
          attributes: ["id", "name"]
        },
        {
          model: DeviceType,
          attributes: ["id", "name","panelConnected"]
        },
        {
                model: CameraPresets,
                attributes: ["presetName"],
        }
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    order: [["createdAt", "ASC"]]
    });
  return listmapping
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function updateDeviceCameraMapping(data) {
  try {
    const {id,...updatedata} = data;
  const mapping = await DeviceCameraMapping.findByPk(id);
    if (!mapping) {
      throw new Error("No Preset Mapping found ");
    }
    await mapping.update(updatedata,{where:{id}});
  } catch (error) {
    console.log(error);
    throw error;
  }
}
async function removeDeviceCameraMapping(data) {
  try {
    const {id} = data;
  const mapping = await DeviceCameraMapping.findByPk(id);
    if (!mapping) {
      throw new Error("No Preset Mapping found ");
    }
    await mapping.destroy(id);
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function listDeviceType() {
  try {
  const listDeviceType = await DeviceType.findAll({
    attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    order: [["createdAt", "ASC"]],
    })
  return listDeviceType
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function listCameraPresets(data) {
  try {
  const { cameraId } = data;

    const whereCondition = cameraId ? { cameraId } : {}; // conditionally add filter

    const presets = await CameraPresets.findAll({
      where: whereCondition,
       attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
    order: [["presetId", "ASC"]],
    });
  return presets
  } catch (error) {
    console.log(error);
    throw error;
  }
}


async function listlatestAlarmPopup() {
    try {
        // --- 1. Fetch Latest DTS Alarm (A1: Zone-based, A2: Channel-based) ---

        // A1. Latest Zone-Based Alarm (REQUIRES zoneId & alarmPosition)
        const latestZoneDtsAlarm = await Alarm.findOne({
            where: { 
                isCleared: false,
                zoneId: { [Op.ne]: null } 
            },
            order: [['createdAt', 'DESC']],
            attributes: ['id', 'zoneId', 'channelId', 'createdAt', 'alarmPosition'], 
            include: [
                {
                    model: Zone,
                    attributes: [], 
                    where: { isDeleted: false },
                    required: true, 
                    include: [{
                        model: Channel,
                        attributes: ['deviceId'],
                        where: { isDeleted: false },
                        required: true 
                    }]
                },
            ],
            raw: true
        });

        // A2. Latest Direct Channel-Based Alarm (REQUIRES channelId & alarmPosition, zoneId IS NULL)
        const latestChannelDtsAlarm = await Alarm.findOne({
            where: { 
                isCleared: false, 
                // *** FIX 1: Add isDisabled filter *** 
                zoneId: null,
                // *** FIX 2: Explicitly target Channel alarms ***
                channelId: { [Op.ne]: null }
            },
            order: [['createdAt', 'DESC']],
            attributes: ['id', 'zoneId', 'channelId', 'createdAt', 'alarmPosition'],
            include: [
                {
                    model: Channel,
                    attributes: ['deviceId'],
                    where: { isDeleted: false },
                    required: true
                }
            ],
            raw: true
        });

        // Combine DTS results
        let latestDtsAlarm = null;
        let latestDtsTimestamp = new Date(0);

        if (latestZoneDtsAlarm && new Date(latestZoneDtsAlarm.createdAt) > latestDtsTimestamp) {
            latestDtsTimestamp = new Date(latestZoneDtsAlarm.createdAt);
            latestDtsAlarm = latestZoneDtsAlarm;
        }
        if (latestChannelDtsAlarm && new Date(latestChannelDtsAlarm.createdAt) > latestDtsTimestamp) {
            latestDtsTimestamp = new Date(latestChannelDtsAlarm.createdAt);
            latestDtsAlarm = latestChannelDtsAlarm;
        }


        // --- 2. Latest Smoke Alarm ---
        const latestSmokeAlarm = await SmokeAlarm.findOne({
            // Consider adding a where: { isDisabled: false } if applicable to SmokeAlarm
            order: [['createdAt', 'DESC']],
            attributes: ['id', 'smokeSensorId', 'createdAt'],
            include: [{
                model: SmokeSensor,
                attributes: ['id', 'status'],
                where: {
                    isDeleted: false,
                    status: { [Op.in]: ["Fire", "Pre Alarm"] }, 
                },
                required: true,
            }],
            raw: true
        });

        // --- 3. Latest Humidity Alarm ---
        const latestHumAlarmRecord = await HumidityAlarm.findOne({
            // Consider adding a where: { isDisabled: false } if applicable to HumidityAlarm
            order: [['createdAt', 'DESC']],
            attributes: ['id', 'humiditysensorId', 'alarmType', 'createdAt'],
            include: [{
                model: HumiditySensor,
                attributes: ['id', 'temperatureAlarm', 'humidityAlarm'],
                where: { isDeleted: false },
                required: true,
            }],
            raw: true,
        });
        
        let latestHumAlarm = null;
        if (latestHumAlarmRecord) {
            const alarmTypeMatches = (latestHumAlarmRecord.alarmType === 'temperature' && latestHumAlarmRecord['HumiditySensor.temperatureAlarm']) ||
                                     (latestHumAlarmRecord.alarmType === 'humidity' && latestHumAlarmRecord['HumiditySensor.humidityAlarm']);
            if (alarmTypeMatches) {
                latestHumAlarm = latestHumAlarmRecord;
            }
        }

        // --- 4. Compare All Three Candidates to Find Absolute Latest (FIXED LOGIC) ---
        
        let absoluteLatestAlarm = null;
        let finalLatestTimestamp = new Date(0);

        // Initialize baseline with DTS alarm
        if (latestDtsAlarm) {
            finalLatestTimestamp = latestDtsTimestamp; 
            absoluteLatestAlarm = { 
                type: 'DTS', 
                data: latestDtsAlarm, 
                time: finalLatestTimestamp 
            };
        }
        
        const candidates = [
            { type: 'SMOKE', data: latestSmokeAlarm, time: latestSmokeAlarm ? new Date(latestSmokeAlarm.createdAt) : new Date(0) },
            { type: 'HUM', data: latestHumAlarm, time: latestHumAlarm ? new Date(latestHumAlarm.createdAt) : new Date(0) },
        ];
        
        for (const candidate of candidates) {
            // This is the core logic that should select the HUM alarm if its time is > finalLatestTimestamp
            if (candidate.data && candidate.time > finalLatestTimestamp) { 
                finalLatestTimestamp = candidate.time;
                absoluteLatestAlarm = candidate;
            }
        }
        
        console.log(absoluteLatestAlarm, "absoluteLatestAlarm---------------");
        if (!absoluteLatestAlarm || finalLatestTimestamp.getTime() === new Date(0).getTime()) {
            return { cameraId: null, type: null, deviceId: null };
        }

        // --- 5. Determine the Camera Mapping Condition & Fetch Mapping ---
        
        let mappingCondition = {};
        let deviceId = null;
        let cameraDetails = null;

        switch (absoluteLatestAlarm.type) {
            case 'DTS':
                const data = absoluteLatestAlarm.data;
                const zoneId = data.zoneId;
                const channelId = data.channelId;
                const alarmPosition = data.alarmPosition;

                if (zoneId !== null) {
                    cameraDetails = await getCameraPresetForAlarmPosition(zoneId, alarmPosition);
                } else if (channelId !== null) {
                    cameraDetails = await getCameraPresetForChannel(channelId, alarmPosition);
                }
                
                if (cameraDetails) {
                    break; 
                }
                
                // FALLBACK: Generic DTS mapping
                let dtsId = zoneId 
                            ? data['Zone.Channel.deviceId'] 
                            : data['Channel.deviceId']; 

                if (!dtsId) {
                    return { cameraId: null, type: absoluteLatestAlarm.type, deviceId: data.channelId }; 
                }

                deviceId = dtsId;
                mappingCondition = { 
                    deviceId: dtsId,
                    smokeSensorId: null, 
                    humiditysensorId: null 
                };
                break;

            case 'SMOKE':
                deviceId = absoluteLatestAlarm.data.smokeSensorId;
                mappingCondition = { 
                    smokeSensorId: deviceId,
                    humiditysensorId: null,
                    deviceId: null 
                };
                break;

            case 'HUM':
                deviceId = absoluteLatestAlarm.data.humiditysensorId;
                mappingCondition = { 
                    humiditysensorId: deviceId, 
                    smokeSensorId: null,
                    deviceId: null 
                };
                break;
        }
        
        // Generic Lookup if positional mapping failed
        if (!cameraDetails) {
            const mapping = await DeviceCameraMapping.findOne({
                where: mappingCondition,
                order: [['id', 'DESC']],
                include: [
                    { model: Camera, attributes: ['id', 'channel', 'ptz'] },
                    { model: CameraPresets, attributes: ["presetId"] },
                ],
            });
            
            if (mapping) {
                cameraDetails = {
                    cameraId: mapping.cameraId,
                    presetId: mapping.CameraPreset?.presetId || 0,
                    channel: mapping.Camera.channel,
                    cameraType: mapping.Camera.ptz
                };
            }
        }

        if (!cameraDetails) {
            return { cameraId: null, type: absoluteLatestAlarm.type, deviceId: deviceId };
        }
        
        // PTZ Control
        const ptzDta = {
            cameraId: cameraDetails.cameraId,
            action: "start",
            channel: cameraDetails.channel,
            code: "GotoPreset",
            arg1: 0,
            arg2: cameraDetails.presetId,
            arg3: 0,
        };
        if(cameraDetails.cameraType === true){ // Use strict comparison
            // Assuming controllCamera is defined in scope
            await controllCamera(ptzDta); 
        }
        
        emitAlarmCameraPopup(cameraDetails.cameraId)
        return cameraDetails.cameraId

    } catch (error) {
        console.error("Error fetching latest active alarm camera ID:", error);
        return { cameraId: null, type: null, deviceId: null };
    }
}
module.exports = {createDeviceCameramapping,listDeviceCameraMapping,updateDeviceCameraMapping,removeDeviceCameraMapping,listDeviceType,listCameraPresets,listlatestAlarmPopup}