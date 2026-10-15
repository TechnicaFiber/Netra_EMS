const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Zone = require("./zone");
const Channel = require("./channel");
const Dts = require("./dts");
const HumiditySensor = require("./humiditySensor");
const Camera = require("./camera");
const SmokeSensor = require("./smokeSensor");
const DeviceType = require("./deviceType");
const CameraPresets = require("./cameraPresets");

const DeviceCameraMapping = sequelize.define("DeviceCameraMapping", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  fromLength: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  toLength: {
    type: DataTypes.FLOAT,
    allowNull: true
  }, 
  deviceId:{
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  channelId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  cameraId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  // presetId: {
  //   type: DataTypes.INTEGER,
  //   allowNull: false,
  // },
  humiditysensorId:{
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  smokeSensorId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
  deviceTypeId:{
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  cameraPresetId:{
    type: DataTypes.INTEGER,
    allowNull: true,
  },
   latestAlarm: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
});

DeviceCameraMapping.belongsTo(Camera,{foreignKey:'cameraId'});
DeviceCameraMapping.belongsTo(Dts,{foreignKey:'deviceId'})
DeviceCameraMapping.belongsTo(Channel,{foreignKey:'channelId'});
DeviceCameraMapping.belongsTo(HumiditySensor,{foreignKey:'humiditysensorId'});
DeviceCameraMapping.belongsTo(SmokeSensor,{foreignKey:'smokeSensorId'});
DeviceCameraMapping.belongsTo(DeviceType,{foreignKey:'deviceTypeId'})
DeviceCameraMapping.belongsTo(CameraPresets,{foreignKey:'cameraPresetId'})
module.exports = DeviceCameraMapping;
