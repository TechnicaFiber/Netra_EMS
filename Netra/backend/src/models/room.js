// models/room.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Page = require('./page');

const Room = sequelize.define('Room', {
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  building: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Page,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  floor: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Page,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  room: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Page,
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  
});
Room.belongsTo(Page, { as: 'buildingName', foreignKey: 'building' });
Room.belongsTo(Page, { as: 'floorName', foreignKey: 'floor' });
Room.belongsTo(Page, { as: 'roomName', foreignKey: 'room' });
module.exports = Room;
