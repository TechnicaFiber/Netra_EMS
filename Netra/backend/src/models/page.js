// models/page.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Page = sequelize.define('Page', {
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true
  },
  backgroundColor: {
    type: DataTypes.STRING,
    allowNull: true
  },
  height: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  width: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  parentId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'Pages',
      key: 'id'
    },
    onUpdate: 'CASCADE',
    onDelete: 'CASCADE'
  }
},);

// Self-referencing association to handle parent-child relationship
Page.hasMany(Page, { as: 'children', foreignKey: 'parentId' });
Page.belongsTo(Page, { as: 'parent', foreignKey: 'parentId' });

module.exports = Page;
