const AlarmStatus = {
  PENDING: "Pending",
  ACKNOWLEDGE: "Acknowledge",
  // ESCALATE: 'Escalate',
  RESET: "Reset",
  RESETEDINDTS: "Reset from DTS",
  RESETEDINEMS: "Reset from EMS",
};

const HumidityAlarmStatus = {
  PENDING: "Pending",
  ACKNOWLEDGE: "Acknowledge",
  ESCALATE: 'Escalate',
  UNACKNOWLEDGE : "UnAcknowledge",
  CLEARED: "Cleared"
};
const DTSAlarmStatus = {
  PENDING: "Pending",
  ACKNOWLEDGE: "Acknowledge",
  ESCALATE: 'Escalate',
  CLEARED: "Cleared",
  UNACKNOWLEDGE: "UnAcknowledge",
  RESETEDINDTS: "Reset from DTS",
  RESETEDINEMS: "Reset from EMS",
};

const SmokeAlarmStatus = {
  PENDING: "Pending",
  ACKNOWLEDGE: "Acknowledge",
  UNACKNOWLEDGE : "UnAcknowledge",
  ESCALATE: 'Escalate',
  CLEARED: "Cleared"
};
module.exports = {
  AlarmStatus,
  HumidityAlarmStatus,
  DTSAlarmStatus,
  SmokeAlarmStatus,
};
