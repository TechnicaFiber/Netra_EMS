const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const SmokeSensor = require("../models/smokeSensor")

const SmokeAlarm = sequelize.define("SmokeAlarm", {
  alarmType: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  smokeSensorId: {
    type: DataTypes.INTEGER,
    allowNull: false,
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

SmokeAlarm.belongsTo(SmokeSensor,{foreignKey:'smokeSensorId'});

module.exports = SmokeAlarm;
