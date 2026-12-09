const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// A crowd-counting "room": a named batch of cameras that AI-video/video-cpp
// analyzes together (see AI-video/video-cpp/room_config.hpp). roomId is the
// string key ("room1", "room2", ...) that has to match what video-cpp/
// ai-service key their own data by -- see GET /internal/rooms in
// internalRoute.js, which is what actually hands this to video-cpp.
const CrowdRoom = sequelize.define("CrowdRoom", {
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  roomId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  // How many cameras this room may hold (the "Number of Cameras" box, 1..6). The AI program can
  // count at most 6 cameras in total (its detector is built for a batch of 6).
  maxCameras: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 4,
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
});

module.exports = CrowdRoom;
