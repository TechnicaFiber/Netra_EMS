const { syncpresets } = require("../camera/onvif");
const {
  createCamera,
  updateCamera,
  listCamera,
  removeCamera,
  infoCamera,
  createNvrOrCamera,
  updateNvrOrCamera,
  removeNvrOrCamera,
  addCameraGroup,
  updateCameraGroup,
  removeCameraGroup,
  addCameraView,
  removeCameraview,
  getCameraGroup,
  getCameraView,
  listCameramonitor,
} = require("../controllers/cameraController");

const addCamera = async (req, res) => {
  try {
    const { message } = await createCamera(req.body);
    res.status(200).json({
      success: true,
      message,
      // cameraId: camera.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editCamera = async (req, res) => {
  try {
    await updateCamera(req.body);
    res.status(200).json({
      success: true,
      message: "Camera updated successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getCameraInfo = async (req, res) => {
  try {
    const cameraId = req.body.id;
    const camera = await infoCamera(cameraId);
    res.status(200).json({ success: true, data: camera });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllCameras = async (req, res) => {
  try {
    const allCameras = await listCamera(req.body);
    res.status(200).json({ success: true, data: allCameras });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteCamera = async (req, res) => {
  try {
    const cameraId = req.body.id;
    await removeCamera(cameraId);
    res.status(200).json({
      success: true,
      message: "Camera deleted successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addNvrOrCamera = async (req, res) => {
  try {
    const NvrOrCamera = await createNvrOrCamera(req.body);
    const message =
      NvrOrCamera.type == "Camera"
        ? "Camera added successfully"
        : "NVR added successfully";
    res.status(200).json({
      success: true,
      message: message,
      nvrId: NvrOrCamera.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editNvrOrCamera = async (req, res) => {
  try {
    const { id, ...remainingData } = req.body;
    await updateNvrOrCamera(id, remainingData);
    res.status(200).json({
      success: true,
      message: "Nvr/camera updated successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteNvrOrCamera = async (req, res) => {
  try {
    const result = await removeNvrOrCamera(req.body.id);
    res.status(200).json({success: true,message: result.message,});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const createCameraGroup = async (req, res) => {
  try {
    await addCameraGroup(req.body);
    res.status(200).json({
      success: true,
      message: "Camera group added successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const listCameraGroup = async (req, res) => {
  try {
   const data =  await getCameraGroup();
    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editCameraGroup = async (req, res) => {
  try {
    await updateCameraGroup(req.body);
    res.status(200).json({
      success: true,
      message: "Camera group Updated successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteCameraGroup = async (req, res) => {
  try {
    await removeCameraGroup(req.body);
    res.status(200).json({
      success: true,
      message: "Camera group deleted successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const createCameraView = async (req, res) => {
  try {
    await addCameraView(req.body);
    res.status(200).json({
      success: true,
      message: "Camera view added successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteCameraView = async (req, res) => {
  try {
    await removeCameraview(req.body);
    res.status(200).json({
      success: true,
      message: "Camera View deleted successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const listCameraView = async (req, res) => {
  try {
   const data =  await getCameraView();
    res.status(200).json({
      success: true,
      data: data
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllCamerasmonitor = async (req, res) => {
  try {
    const allCameras = await listCameramonitor(req.body);
    res.status(200).json({ success: true, data: allCameras });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const syncCamPreset = async (req, res) => {
  try {
    const id = req.body.id
    await syncpresets(id);
    res.status(200).json({ success: true, message: "cameraPreset synced Successuly" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
module.exports = {
  addCamera,
  editCamera,
  getCameraInfo,
  getAllCameras,
  deleteCamera,
  addNvrOrCamera,
  editNvrOrCamera,
  deleteNvrOrCamera,
  createCameraGroup,
  editCameraGroup,
  deleteCameraGroup,
  createCameraView,
  deleteCameraView,
  listCameraGroup,
  listCameraView,
  getAllCamerasmonitor,
  syncCamPreset
};
