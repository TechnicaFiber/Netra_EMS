const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Zone = require("./zone");
const Channel = require("./channel");

const Alarm = sequelize.define("Alarm", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  alarmType: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  alarmValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue:0,
  },
  alarmPosition: {
    type: DataTypes.FLOAT,
    allowNull: false,
    defaultValue:0,
  },
  isCleared: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue:false,
  },
  zoneId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  channelId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  isDisabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue:false,
  },
  endTime:{
    type:DataTypes.DATE,
    allowNull: true
  }
});

Alarm.belongsTo(Zone,{foreignKey:'zoneId'});
Alarm.belongsTo(Channel,{foreignKey:'channelId'});

module.exports = Alarm;
