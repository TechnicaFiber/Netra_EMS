const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const {
  addHooter,
  editHooter,
  getHooterInfo,
  getAllHooter,
  deleteHooter,
  hooterOff,
} = require("../manager/hooterManager");


router.use("/hooter", jwtAuthenticate);
router.post("/hooter/add", addHooter);
router.post("/hooter/edit", editHooter);
router.post("/hooter/info", getHooterInfo);
router.post("/hooter/list", getAllHooter);
router.post("/hooter/delete", deleteHooter);
router.post("/hooter/mute",hooterOff);

module.exports = router;