const { createDeviceCameramapping,listDeviceCameraMapping, updateDeviceCameraMapping, removeDeviceCameraMapping, listDeviceType, listCameraPresets,listlatestAlarmPopup} = require("../controllers/deviceCamereMappingController");

const addCameraMapping = async (req, res) => {
  try {
     await createDeviceCameramapping(req.body);
    res.status(200).json({
      success: true,message:"Device Mapped successfully"});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getCameraMapping = async (req, res) => {
  try {
    const listmapping = await listDeviceCameraMapping(req.body);
    res.status(200).json({
      success: true,data:listmapping});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editCameraMapping = async (req, res) => {
  try {
     await updateDeviceCameraMapping(req.body);
    res.status(200).json({
      success: true,message:"Device Mapping updated successfully"});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteCameraMapping = async (req, res) => {
  try {
    await removeDeviceCameraMapping(req.body);
    res.status(200).json({
      success: true,message:"Device Mapping deleted successfully"});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getDeviceType = async (req, res) => {
  try {
    const listdevicetype = await listDeviceType();
    res.status(200).json({
      success: true,data:listdevicetype});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getCameraPresets = async (req, res) => {
  try {
    const listPresets = await listCameraPresets(req.body);
    res.status(200).json({
      success: true,data:listPresets});
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};



module.exports ={ addCameraMapping,getCameraMapping,editCameraMapping,deleteCameraMapping,getDeviceType,getCameraPresets}