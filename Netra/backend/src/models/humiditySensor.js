const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Room = require('./room');
const { comparisonOperators } = require('../enums/comparisonOperators');
const Hooter = require('./hooter');

const HumiditySensor = sequelize.define('HumiditySensor', {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  ip: {
    type: DataTypes.STRING,
    allowNull: false
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  temperatureThreshold: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  humidityThreshold: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue: 0,
  },
  latestTemperature: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue: 0,
  },
  latestHumidity: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue: 0,
  },
  isOnline:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  temperatureAlarm:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  humidityAlarm:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  humidityCompare:{
    type:DataTypes.STRING,
    allowNull: false,
    defaultValue: comparisonOperators.GT,
    validate: {
      isIn: [[comparisonOperators.LT, comparisonOperators.GT, comparisonOperators.LTE, comparisonOperators.GTE]]
    }
  },
  temperatureCompare:{
    type:DataTypes.STRING,
    allowNull: false,
    defaultValue: comparisonOperators.GT,
    validate: {
      isIn: [[comparisonOperators.LT, comparisonOperators.GT, comparisonOperators.LTE, comparisonOperators.GTE]]
    }
  },
  roomId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Room,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL'
  },
  isDeleted:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  hooterId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Hooter,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL'
  },
});

HumiditySensor.belongsTo(Room, { foreignKey: 'roomId' });
HumiditySensor.belongsTo(Hooter, { foreignKey: 'hooterId' });
module.exports = HumiditySensor;
