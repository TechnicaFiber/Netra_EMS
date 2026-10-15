const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Dts = require("./dts");

const Registry = sequelize.define("Registry", {
  systemStatusAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue:0,
  },
  fibreBrokenAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  fibreAlarmAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  zoneAlarmAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  resetcontrol: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue:0,
  },
  fibreBrokenPositionAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  zoneAlarmValueAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  channelEventTimeAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  zoneRealTimeAddress: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  deviceId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
});

Registry.belongsTo(Dts, { foreignKey: "deviceId" });

module.exports = Registry;