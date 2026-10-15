const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Page = require('./page');
const Channel = require('./channel');
const Zone = require('./zone');

const Line = sequelize.define('Line', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  forwardPoints: {
    type: DataTypes.ARRAY(DataTypes.JSONB),
    allowNull: true,
  },
  reversePoints: {
    type: DataTypes.ARRAY(DataTypes.JSONB),
    allowNull: true,
  },
  pageId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'Pages',
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  zoneId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Zones',
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  fiberColour:{
    type: DataTypes.STRING,
    allowNull: true
  },
  fiberThickness : {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  forwardChannelId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Channels',
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
  reverseChannelId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Channels',
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  },
});

// Establish the relationship with Page
Page.hasMany(Line, { as: 'lines', foreignKey: 'pageId' });
Line.belongsTo(Page, { foreignKey: 'pageId' });

// Establish the relationship with Channel
Channel.hasMany(Line, { as: 'forwardLines', foreignKey: 'forwardChannelId' });
Channel.hasMany(Line, { as: 'reverseLines', foreignKey: 'reverseChannelId' });
Line.belongsTo(Channel, { as: 'forwardChannel', foreignKey: 'forwardChannelId' });
Line.belongsTo(Channel, { as: 'reverseChannel', foreignKey: 'reverseChannelId' });
Zone.hasMany(Line, { as: 'lines', foreignKey: 'zoneId' });
Line.belongsTo(Zone, { as: "zone", foreignKey: "zoneId" });

module.exports = Line;
