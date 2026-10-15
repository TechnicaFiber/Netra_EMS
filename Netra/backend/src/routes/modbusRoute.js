const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isOperatorOrAdminOrUser } = require("../middleware/userMiddleware");
const { resetDTS } = require("../manager/modbusmanager");

router.use("/dts", jwtAuthenticate);
router.post("/dts/resetcontrol", isOperatorOrAdminOrUser, resetDTS);
module.exports = router;
