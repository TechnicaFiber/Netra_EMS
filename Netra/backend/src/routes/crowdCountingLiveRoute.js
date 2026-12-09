const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const controller = require("../crowdCounting/controller");

// Live crowd counting numbers and commands. The numbers themselves are kept by
// src/crowdCounting/crowdState.js (fed by the AI program over a WebSocket, see aiLink.js).
router.use("/crowd-counting", jwtAuthenticate);

router.get("/crowd-counting/state", controller.getState);
router.post("/crowd-counting/reset-counts", isUserOrAdmin, controller.resetCounts);
router.post("/crowd-counting/set-occupancy", isUserOrAdmin, controller.setOccupancy);
// counting lines (Configure Line): read all, save one; the picture to draw on
router.get("/crowd-counting/line-config", controller.getLineConfig);
router.post("/crowd-counting/line-config", isUserOrAdmin, controller.saveLineConfig);
router.post("/crowd-counting/camera/:id/snapshot", isUserOrAdmin, controller.cameraSnapshot);

module.exports = router;
