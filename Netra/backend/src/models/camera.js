const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Room = require("./room");
const { link } = require("../routes/userRoute");
const CameraDetails = require("./cameraDetail");
const CameraGroup = require("./cameraGroup");
const CameraView = require("./cameraView");

const Camera = sequelize.define("Camera", {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  // ip: {
  //   type: DataTypes.STRING,
  //   allowNull: false,
  // },
  // port: {
  //   type: DataTypes.INTEGER,
  //   allowNull: false,
  // },
  // username: {
  //   type: DataTypes.STRING,
  //   allowNull: false,
  // },
  // password: {
  //   type: DataTypes.STRING,
  //   allowNull: false,
  // },
  isOnline: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  link: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  connectionType:{
    type: DataTypes.STRING,
    allowNull: false,
  },
  // averageTemp:{
  //   type: DataTypes.FLOAT,
  //   allowNull: true,
  //   defaultValue : 0
  // },
  // maxTemp:{
  //   type: DataTypes.FLOAT,
  //   allowNull: true,
  //   defaultValue : 0
  // }
  // ,
  // maxPosition:{
  //   type: DataTypes.STRING,
  //   allowNull: true,
  //   defaultValue : 0
  // },
  // minTemp:{
  //   type: DataTypes.FLOAT,
  //   allowNull: true,
  //   defaultValue : 0
  // },
  // minPosition:{
  //   type: DataTypes.STRING,
  //   allowNull: true,
  //   defaultValue : 0
  // },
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
  ptz: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  zoom : {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  channel: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  rtsplink: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  preset: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
   groupId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  viewId: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
});

Camera.belongsTo(Room, { foreignKey: 'roomId' });
Camera.belongsTo(CameraDetails, { foreignKey: 'nvrId'});
Camera.belongsTo(CameraGroup, { foreignKey: 'groupId'});
Camera.belongsTo(CameraView, { foreignKey: 'viewId'});
module.exports = Camera;
