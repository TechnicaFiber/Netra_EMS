const { Model } = require("sequelize");
const Camera = require("../models/camera");
const { CameraDetails } = require("../models");

async function getCameraById(cameraId) {
  try {
    const camera = await Camera.findOne({
      where: {
        id: cameraId,
        isDeleted: false,
      },
      include: [
        {
          model: CameraDetails,
        },
      ],
    });
    if (!camera) {
      throw new Error("Camera not found");
    }
    return camera;
  } catch (error) {
    console.error("Error fetching camera details:", error);
    throw error;
  }
}

module.exports = {
  getCameraById,
};
