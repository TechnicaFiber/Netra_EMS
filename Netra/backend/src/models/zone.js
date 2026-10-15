const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Channel = require("./channel");

const Zone = sequelize.define("Zone", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  zoneName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  zoneStart: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  subzoneCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  zoneStop: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  relay: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  maxTempEnable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  maxTempValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  minTempEnable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  minTempValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  tempRateEnable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  tempRateValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  prealarmEnable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  prealarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  deviationAlarmEnable: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  deviationAlarmValue: {
    type: DataTypes.FLOAT,
    allowNull: true,
  },
  alarmStatus: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  zoneNumber: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
});

Zone.belongsTo(Channel, { foreignKey: "channelId" });

module.exports = Zone;
