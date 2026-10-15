const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Camera = require("./camera");

const CameraPresets = sequelize.define("CameraPresets", {
  presetId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  presetName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  cameraId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
},
{
  sequelize,
  modelName: 'CameraPresets',
  indexes: [
    {
      unique: true,
      fields: ['cameraId', 'presetId']
    }
  ]
});
CameraPresets.belongsTo(Camera, { foreignKey: "cameraId" });
module.exports = CameraPresets;
