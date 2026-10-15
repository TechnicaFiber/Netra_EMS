const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addCamera,
  editCamera,
  getCameraInfo,
  getAllCameras,
  deleteCamera,
  addNvrOrCamera,
  editNvrOrCamera,
  deleteNvrOrCamera,
  createCameraGroup,
  deleteCameraGroup,
  createCameraView,
  listCameraGroup,
  listCameraView,
  editCameraGroup,
  deleteCameraView,
  getAllCamerasmonitor,
  syncCamPreset
} = require("../manager/cameraManager");

router.use("/camera", jwtAuthenticate);
router.post("/camera/create", isUserOrAdmin, addCamera);
router.post("/camera/create/nvr", isUserOrAdmin, addNvrOrCamera);
router.post("/camera/update", isUserOrAdmin, editCamera);
router.post("/camera/info", getCameraInfo);
router.post("/camera/list", getAllCameras);
router.post("/camera/remove", isUserOrAdmin, deleteCamera);
router.post("/camera/update/nvr", isUserOrAdmin, editNvrOrCamera);
router.post("/camera/remove/nvr", isUserOrAdmin, deleteNvrOrCamera);
router.post("/camera/group/create", isUserOrAdmin,createCameraGroup);
router.post("/camera/group/edit", isUserOrAdmin,editCameraGroup);
router.post("/camera/group/delete", isUserOrAdmin,deleteCameraGroup);
router.post("/camera/group/list", isUserOrAdmin,listCameraGroup)
router.post("/camera/view/create", isUserOrAdmin,createCameraView);
router.post("/camera/view/delete", isUserOrAdmin,deleteCameraView);
router.post("/camera/view/list", isUserOrAdmin,listCameraView)
router.post("/camera/list/monitor", isUserOrAdmin,getAllCamerasmonitor)
router.post("/camera/sync",syncCamPreset)
module.exports = router;
