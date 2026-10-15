const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const PannelVendor = require('./pannelVendor');

const SmokePanel = sequelize.define('SmokePannel', {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: false
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  startingAddress: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  slaveId:{
    type:DataTypes.INTEGER,
    allowNull: false,
  },
  totalloopcard:{
    type:DataTypes.INTEGER,
    allowNull: false,
  },
  isDeleted:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  MainsStatus:{
    type:DataTypes.STRING,
    allowNull: true
  },
  BatteryStatus:{
    type:DataTypes.STRING,
    allowNull: true
  },
  ChargerStatus:{
    type:DataTypes.STRING,
    allowNull: true
  },
  NAC1Status:{
    type:DataTypes.STRING,
    allowNull: true
  },
  NAC2Status:{
    type:DataTypes.STRING,
    allowNull: true
  },
  isOnline: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  }
});
SmokePanel.belongsTo(PannelVendor,{foreignKey : "vendorId"})
module.exports = SmokePanel;
