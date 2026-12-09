const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Camera = require("./camera");

// The crowd-counting line of one camera (Crowd Counting > Add Room & Camera > Configure Line).
// Points are fractions of the picture (0..1), the same numbers the AI program works with.
// Walking from (x1,y1) to (x2,y2), the IN side is on the left on screen; "invert" swaps IN and OUT.
// The AI program reads these lines from GET /internal/crowd/ai-config (src/crowdCounting/aiConfig.js).
// Kept per camera (not per room), so a camera keeps its line when it is moved to another room.
const CrowdCameraLine = sequelize.define("CrowdCameraLine", {
  cameraId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    references: { model: Camera, key: "id" },
    onUpdate: "CASCADE",
    onDelete: "CASCADE",
  },
  x1: { type: DataTypes.FLOAT, allowNull: false },
  y1: { type: DataTypes.FLOAT, allowNull: false },
  x2: { type: DataTypes.FLOAT, allowNull: false },
  y2: { type: DataTypes.FLOAT, allowNull: false },
  invert: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
});

CrowdCameraLine.belongsTo(Camera, { foreignKey: "cameraId" });

module.exports = CrowdCameraLine;
