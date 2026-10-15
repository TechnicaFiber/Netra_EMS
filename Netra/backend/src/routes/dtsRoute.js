const express = require("express");
const router = express.Router();
const jwtAuthenticate = require("../middleware/jwtMiddleware");
const { isUserOrAdmin } = require("../middleware/userMiddleware");
const {
  addDts,
  editDts,
  getDtsInfo,
  getAllDts,
  deleteDts,
  listComs,
  temperatureAverage,
  deleteoldtemperaturedata,
  getAllDashboard,
  getAllFilterDts,
  temperatureMaximum,
} = require("../manager/dtsManager");
const { uploadImage, deleteImage } = require("../manager/imageManager");
const { upload } = require("../middleware/multerMiddleware");

router.use("/dts", jwtAuthenticate);
router.post("/dts/add", isUserOrAdmin, addDts);
router.post("/dts/edit", isUserOrAdmin, editDts);
router.post("/dts/info", getDtsInfo);
router.post("/dts/list", getAllDts);
router.post("/dts/delete", isUserOrAdmin, deleteDts);
router.post("/dts/coms", isUserOrAdmin, listComs);
router.post("/upload", jwtAuthenticate, upload.single("image"), uploadImage);
router.post("/delete/image", jwtAuthenticate, deleteImage);
router.post("/dts/filter", getAllFilterDts);
router.post("/dts/dashboard", getAllDashboard);
router.post("/dts/temperatureaverage", temperatureAverage);
router.post("/dts/temperatureMaximum", temperatureMaximum);

module.exports = router;
