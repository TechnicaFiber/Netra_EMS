const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CameraView = sequelize.define("CameraView", {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  gridView: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
   cameraOrder: {
    type:  DataTypes.ARRAY(DataTypes.INTEGER),
    allowNull: false,
  },
});

module.exports = CameraView;
