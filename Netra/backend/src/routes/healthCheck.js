const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { gethealthCheck ,handshake} = require("../manager/healthCheckManager");

router.use("/health", jwtAuthenticate);
router.post("/health/check",gethealthCheck);
router.post("/handShake",handshake);
module.exports = router;