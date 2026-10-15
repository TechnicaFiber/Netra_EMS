const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isAdmin, isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addChannel,
  editChannel,
  getChannelInfo,
  getAllChannel,
  deleteChannel,
  getAllFilterChannel,
  addChannelCordinates,
  getChannelCordinates,
} = require("../manager/channelManager");

router.use("/channel", jwtAuthenticate);
router.post("/channel/add", isUserOrAdmin, addChannel);
router.post("/channel/edit", isUserOrAdmin, editChannel);
router.post("/channel/info", getChannelInfo);
router.post("/channel/list", getAllChannel);
router.post("/channel/delete", isUserOrAdmin, deleteChannel);
router.post("/channel/filter", getAllFilterChannel);
router.post("/channel/cordinates/add", addChannelCordinates); //deprecated
router.post("/channel/cordinates", getChannelCordinates); //deprecated

module.exports = router;
