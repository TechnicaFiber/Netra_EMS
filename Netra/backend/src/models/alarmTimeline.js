const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Alarm = require("./alarm");
const User = require("./user");
const HumidityAlarm = require("./humidityAlarm");
const SmokeAlarm = require("./smokeAlarm");

const AlarmTimeline = sequelize.define("AlarmTimeline", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  alarmStatus: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  ActionTakenById: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  AssignedToId: {
    type: DataTypes.INTEGER,
    allowNull: true,
  },
  comment: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  alarmId :{
    type: DataTypes.INTEGER,
    allowNull : true
  }, 
  humidityalarmId :{
    type: DataTypes.INTEGER,
    allowNull : true
  },
  smokealarmId :{
    type: DataTypes.INTEGER,
    allowNull : true
  }
});

AlarmTimeline.belongsTo(Alarm,{foreignKey:"alarmId"});
AlarmTimeline.belongsTo(User,{foreignKey:"ActionTakenById", as:"ActionTakenBy"});
AlarmTimeline.belongsTo(User,{foreignKey:"AssignedToId", as: "TaskAssignedTo"});
AlarmTimeline.belongsTo(HumidityAlarm,{foreignKey:"humidityalarmId"});
AlarmTimeline.belongsTo(SmokeAlarm,{foreignKey:"smokealarmId"});

module.exports = AlarmTimeline;
