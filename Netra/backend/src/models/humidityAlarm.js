const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const HumiditySensor = require("../models/humiditySensor")

const HumidityAlarm = sequelize.define("HumidityAlarm", {
  alarmType: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  alarmValue: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  humiditysensorId: {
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

HumidityAlarm.belongsTo(HumiditySensor,{foreignKey:'humiditysensorId'});

module.exports = HumidityAlarm;
