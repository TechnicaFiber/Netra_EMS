const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Page = require('./page');


const Label = sequelize.define('Label', {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  width: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  height: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  top: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  bottom: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  right:{
    type: DataTypes.FLOAT,
    allowNull: true
  },
  left:{
    type: DataTypes.FLOAT,
    allowNull: true
  },
  fontsize:{
    type: DataTypes.FLOAT,
    allowNull: true
  },
  colour:{
    type: DataTypes.STRING,
    allowNull: true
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
  parentId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
});

Label.belongsTo(Page,{foreignKey:'pageId'});
Label.belongsTo(Page,{foreignKey:'parentId'})

module.exports = Label;
