const SensorType = {
  Camera: "camera",
  Smoke: "smoke",
  Humidity: "humidity",
};

const PannelsensorType = {
  Smoke: "Smoke",
};

const AllsensorType = {
  Humidity: "Humidity",
};

const DeviceTypes = [
  { name: "Smoke Sensor", panelConnected: true },
  { name: "Humidity Sensor", panelConnected: false },
  { name: "DTS", panelConnected: true }
];

module.exports = {
  SensorType,
  PannelsensorType,
  AllsensorType,
  DeviceTypes
};
