const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { camStream, camControll, setpreset, startWebRTCStream, stopWebRTCStream, webRTCStreamStatus } = require("../manager/streamManager");

router.use("/camera", jwtAuthenticate);
router.post("/stream", camStream);
router.post("/camera/control/", camControll);
router.post("/camera/preset",setpreset);
router.post("/stream/webrtc/start", jwtAuthenticate, startWebRTCStream);
router.post("/stream/webrtc/stop", jwtAuthenticate, stopWebRTCStream);
router.post("/stream/webrtc/status", jwtAuthenticate, webRTCStreamStatus);

module.exports = router;
