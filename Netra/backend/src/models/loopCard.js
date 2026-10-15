const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const SmokePanel = require('./SmokePanel');

const loopCard = sequelize.define('loopCard', {
  loopCardId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  startingAddress : {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  isDeleted:{
    type:DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
});

loopCard.belongsTo(SmokePanel, {foreignKey : "panelId"})
module.exports = loopCard;
