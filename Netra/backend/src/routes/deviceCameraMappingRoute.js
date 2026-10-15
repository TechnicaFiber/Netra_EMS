const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { addCameraMapping,getCameraMapping, editCameraMapping, deleteCameraMapping, getDeviceType, getCameraPresets } = require("../manager/deviceCameraMappingManager");

router.use("/device", jwtAuthenticate);
router.use("/camera", jwtAuthenticate);
router.use("/devicecameramapping", jwtAuthenticate);
router.post("/devicecameramapping/add", addCameraMapping);
router.post("/devicecameramapping/list", getCameraMapping);
router.post("/devicecameramapping/update", editCameraMapping);
router.post("/devicecameramapping/delete", deleteCameraMapping);
router.post("/device/type", getDeviceType);
router.post("/camera/getpreset", getCameraPresets);
module.exports = router;
