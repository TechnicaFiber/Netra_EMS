const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addSubzone,
  editSubzone,
  getSubzoneInfo,
  getAllSubzone,
  deleteSubzone,
  getAllFilterSubzone,
} = require("../manager/subzoneManager");

router.use("/subzone", jwtAuthenticate);
router.post("/subzone/add", isUserOrAdmin, addSubzone);
router.post("/subzone/edit", isUserOrAdmin, editSubzone);
router.post("/subzone/info", getSubzoneInfo);
router.post("/subzone/list", getAllSubzone);
router.post("/subzone/delete", isUserOrAdmin, deleteSubzone);
router.post("/subzone/filter", getAllFilterSubzone);

module.exports = router;
