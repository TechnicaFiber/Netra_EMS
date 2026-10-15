const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const CrowdRoom = require("./crowdRoom");
const Camera = require("./camera");

// Join table: which of the ALREADY-REGISTERED Netra cameras (Camera/
// CameraDetails -- same ones onvif.js resolves RTSP for) belong to which
// crowd-counting room, and in what display order. Deliberately does not
// duplicate ip/username/password -- those live only in Camera/CameraDetails,
// exactly like AI-video/video-cpp/room_config.hpp already assumes
// (camera_ids are Camera.id primary keys, passed as strings).
const CrowdRoomCamera = sequelize.define("CrowdRoomCamera", {
  crowdRoomId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: CrowdRoom,
      key: "id",
    },
    onUpdate: "CASCADE",
    onDelete: "CASCADE",
  },
  cameraId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Camera,
      key: "id",
    },
    onUpdate: "CASCADE",
    onDelete: "CASCADE",
  },
  displayIndex: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
  },
});

CrowdRoom.hasMany(CrowdRoomCamera, { foreignKey: "crowdRoomId", as: "roomCameras" });
CrowdRoomCamera.belongsTo(CrowdRoom, { foreignKey: "crowdRoomId" });
CrowdRoomCamera.belongsTo(Camera, { foreignKey: "cameraId" });

module.exports = CrowdRoomCamera;
