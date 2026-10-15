const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const multer = require("multer");
const upload = multer({ dest: "uploads/" });
const {
  addPanel,
  addSensor,
  editSmokeSensor,
  getSmokeSensorInfo,
  getAllSmokeSensor,
  deleteSmokePanel,
  getloopcard,
  editSmokePanel,
  getAllSmokePanel,
  getPannelsensorType,
  gesensorType,
  getpannelwithsensor,
  addVendorConfig,
  getAllVendor,
  editVendordetials,
  deleteVendordetials,
  getsmokeSensorAlarm,
} = require("../manager/smokeSensorManager");

router.use("/smoke", jwtAuthenticate);
router.use("/pannel", jwtAuthenticate);
router.use("/vendor", jwtAuthenticate);
router.use("/sensor", jwtAuthenticate);
router.post("/smoke/addpanel", isUserOrAdmin, addPanel);
router.post("/smoke/addsensor", isUserOrAdmin, addSensor);
router.post("/smoke/listloopcard", isUserOrAdmin, getloopcard);
router.post("/smoke/editpanel", isUserOrAdmin, editSmokePanel);
router.post("/smoke/editsensor", isUserOrAdmin, editSmokeSensor);
router.post("/smoke/info", getSmokeSensorInfo);
router.post("/smoke/list", getAllSmokePanel);
router.post("/smoke/listsensor", getAllSmokeSensor);
router.post("/smoke/delete", isUserOrAdmin, deleteSmokePanel);
router.post("/pannel/listSensorType", getPannelsensorType);
router.post("/sensor/listSensorType", gesensorType);
router.post("/sensor/listPannelSensor", getpannelwithsensor);
router.post("/vendor/add", upload.single("file"), addVendorConfig);
router.post("/vendor/list", isUserOrAdmin, getAllVendor);
router.post("/vendor/edit", isUserOrAdmin,upload.single("file"), editVendordetials);
router.post("/vendor/delete", isUserOrAdmin, deleteVendordetials);
router.post("/smoke/alarm/list", getsmokeSensorAlarm);
module.exports = router;
