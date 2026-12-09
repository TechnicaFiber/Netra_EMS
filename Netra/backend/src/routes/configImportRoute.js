const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  loadChannelConfiguration,
  loadZoneConfiguration,
} = require("../manager/configImportManager");

router.use("/config/load", jwtAuthenticate);
router.post("/config/load/channels", isUserOrAdmin, loadChannelConfiguration);
router.post("/config/load/zones", isUserOrAdmin, loadZoneConfiguration);

module.exports = router;
