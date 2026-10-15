const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CameraDetails = sequelize.define("CameraDetails", {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  ip: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  password: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  channelCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  type : {
    type: DataTypes.STRING,
    allowNull: false,
  },
  streamType : {
    type: DataTypes.STRING,
    allowNull: false,
  }
});

module.exports = CameraDetails;
