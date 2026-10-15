const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Zone = require("./zone");

const ZoneAlarmInfo = sequelize.define("ZoneAlarmInfo", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  maxTemperatureAlarmTriggered: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  maxTemperatureAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  },
  maxTemperatureAlarmPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue:0,
  },
  minTemperatureAlarmTriggered: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  minTemperatureAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  },
  minTemperatureAlarmPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue:0,
  },
  rateAlarmTriggered: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  rateAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  },
  rateAlarmPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue:0,
  },
  preAlarmTriggered: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  preAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  },
  preAlarmPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue:0,
  },
  deviationAlarmTriggered: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  deviationAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  },
  deviationAlarmPosition: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue:0,
  },
  zoneId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
});

ZoneAlarmInfo.belongsTo(Zone, { foreignKey: "zoneId" });

module.exports = ZoneAlarmInfo;
