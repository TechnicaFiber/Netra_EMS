const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  addPage,
  editPage,
  getPageInfo,
  getAllPage,
  deletePage,
  addLines,
  getDashboardPage,
  editLine,
  getAllPagesForRoom,
  getTemperatureForLine,
  deleteLine,
  addSensorIcons,
  deleteSensorIcon,
  mappingSensorIcons,
  addLabel,
  editLabel,
  deleteLabel,
  importPage,
} = require("../manager/pageManager");
const { isUserOrAdmin } = require("../middleware/userMiddleware");

router.use("/page", jwtAuthenticate);
router.use("/line", jwtAuthenticate);
router.post("/page/add", isUserOrAdmin, addPage);
router.post("/page/edit", isUserOrAdmin, editPage);
router.post("/page/info", getPageInfo);
router.post("/page/list", getAllPage);
router.post("/page/delete", isUserOrAdmin, deletePage);
router.post("/page/line", isUserOrAdmin, addLines);
router.post("/page/dashboard", getDashboardPage);
router.post("/line/edit", isUserOrAdmin, editLine);
router.post("/line/delete", isUserOrAdmin, deleteLine);
router.post("/page/room", isUserOrAdmin, getAllPagesForRoom);
router.post("/line/temperature", getTemperatureForLine);
router.post("/page/sensor", isUserOrAdmin, addSensorIcons);
router.post("/page/sensor/delete", isUserOrAdmin, deleteSensorIcon);
router.post("/page/sensor/connect", isUserOrAdmin, mappingSensorIcons);
router.post("/page/label/add", isUserOrAdmin, addLabel);
router.post("/page/label/edit", isUserOrAdmin, editLabel);
router.post("/page/label/delete", isUserOrAdmin, deleteLabel);
router.post("/page/importPage", isUserOrAdmin, importPage);
module.exports = router;
