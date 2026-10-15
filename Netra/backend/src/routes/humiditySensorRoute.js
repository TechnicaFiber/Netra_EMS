const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addHumiditySensor,
  editHumiditySensor,
  getHumiditySensorInfo,
  getAllHumiditySensor,
  deleteHumiditySensor,
  getHumidityAlarm,
  getHumiditySensorAlarm,
} = require("../manager/humiditySensorManager");

router.use("/humidity", jwtAuthenticate);
router.post("/humidity/add", isUserOrAdmin, addHumiditySensor);
router.post("/humidity/edit", isUserOrAdmin, editHumiditySensor);
router.post("/humidity/info", getHumiditySensorInfo);
router.post("/humidity/list", getAllHumiditySensor);
router.post("/humidity/delete", isUserOrAdmin, deleteHumiditySensor);
router.post("/humidity/alarm/list", getHumiditySensorAlarm);
module.exports = router;
