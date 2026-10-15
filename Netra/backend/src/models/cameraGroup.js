const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CameraGroup = sequelize.define("CameraGroup", {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  }
});

module.exports = CameraGroup;
