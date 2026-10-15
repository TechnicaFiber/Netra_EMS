const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Room = require('./room');
const loopCard = require('./loopCard');
const { SensorType } = require('../enums/sensorTypes');
const Hooter = require('./hooter');

const SmokeSensor = sequelize.define('SmokeSensor', {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  sensorType: {
    type: DataTypes.STRING,
    allowNull: false
  },
  deviceId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  status: {
    type: DataTypes.STRING,
    allowNull: true
  },
  isDeleted:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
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
  hooterId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: Hooter,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'SET NULL'
  }
});
SmokeSensor.belongsTo(loopCard,{foreignKey : "loopCardId"})
SmokeSensor.belongsTo(Room, { foreignKey: 'roomId' });
SmokeSensor.belongsTo(Hooter, { foreignKey: 'hooterId' });
module.exports = SmokeSensor;
