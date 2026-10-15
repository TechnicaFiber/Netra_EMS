const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  getAllDtsPublic,
  getLatestTemperatureForDts,
  getLatestTemperatureForZoneOrChannel,
} = require("../manager/dtsManager");
const { isExternalUser } = require("../middleware/userMiddleware");
const { getAlarm, getAlarmHistory } = require("../manager/alarmManager");
const { getAllSensorType } = require("../manager/sensorManager");
const {
  getAllHumiditySensor,
  getHumidityAlarm,
} = require("../manager/humiditySensorManager");
const {
  getAllSmokeSensor,
  getsmokeAlarm,
} = require("../manager/smokeSensorManager");

router.post(
  "/public/dts/list",
  jwtAuthenticate,
  isExternalUser,
  getAllDtsPublic
);
router.post("/public/dts/alarms", jwtAuthenticate, isExternalUser, getAlarm);
router.post(
  "/public/dts/alarms/history",
  jwtAuthenticate,
  isExternalUser,
  getAlarmHistory
);
router.post(
  "/public/latest-temperature/dts",
  jwtAuthenticate,
  isExternalUser,
  getLatestTemperatureForDts
);
router.post(
  "/public/latest-temperature/channel-or-zone",
  jwtAuthenticate,
  isExternalUser,
  getLatestTemperatureForZoneOrChannel
);
router.post(
  "/public/sensor/type",
  jwtAuthenticate,
  isExternalUser,
  getAllSensorType
);
router.post(
  "/public/humiditysensor/list",
  jwtAuthenticate,
  isExternalUser,
  getAllHumiditySensor
);
router.post(
  "/public/smokesensor/list",
  jwtAuthenticate,
  isExternalUser,
  getAllSmokeSensor
);
router.post(
  "/public/smokesensor/Alarm",
  jwtAuthenticate,
  isExternalUser,
  getsmokeAlarm
);
router.post(
  "/public/humidity/Alarm",
  jwtAuthenticate,
  isExternalUser,
  getHumidityAlarm
);
module.exports = router;
