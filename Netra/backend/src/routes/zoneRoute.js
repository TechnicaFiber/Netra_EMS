const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addZone,
  editZone,
  getZoneInfo,
  getAllZone,
  deleteZone,
  getZoneDistances,
  getAllFilterZone,
  getZoneDetail,
  getZoneCordinates,
  addZoneCordinates,
} = require("../manager/zoneManager");

router.use("/zone", jwtAuthenticate);
router.post("/zone/add", isUserOrAdmin, addZone);
router.post("/zone/edit", isUserOrAdmin, editZone);
router.post("/zone/info", getZoneInfo);
router.post("/zone/list", getAllZone);
router.post("/zone/delete", isUserOrAdmin, deleteZone);
router.post("/zone/distance", getZoneDistances);
router.post("/zone/filter", getAllFilterZone);
router.post("/zone/zonedetail", getZoneDetail);
router.post("/zone/cordinates", getZoneCordinates); //deprecated
router.post("/zone/cordinates/add", addZoneCordinates); //deprecated

module.exports = router;
