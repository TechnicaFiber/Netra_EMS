const { setpresetz } = require("../camera/onvif");
const { controllCamera } = require("../camera/ptz");
const { getCameraById } = require("../camera/cameraService");
const webrtcStream = require("../camera/webrtcStream");

const camStream = async (req, res) => {
  try {
    const camera = await getCameraById(req.body.cameraId);
    res
      .status(200)
      .json({ success: true, data: camera.link, Type: camera.connectionType });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const camControll = async (req, res) => {
  try {
    await controllCamera(req.body);
    res
      .status(200)
      .json({ success: true, message: "PTZ command sent successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const setpreset = async (req, res) => {
  try {
     await setpresetz(req.body);
    res.status(200).json({ success: true, message : "Preset action successfull"}); 
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const startWebRTCStream = async (req, res) => {
  try {
    const { cameraId } = req.body;
    if (!cameraId) {
      return res.status(400).json({ success: false, message: "cameraId is required" });
    }
    const result = { ...webrtcStream.getStreamStatus(cameraId), signalingPath: `/webrtc?cameraId=${cameraId}` };
    res.status(200).json({ success: true, data: result, Type: "Onvif" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const stopWebRTCStream = async (req, res) => {
  try {
    const { cameraId } = req.body;
    if (!cameraId) {
      return res.status(400).json({ success: false, message: "cameraId is required" });
    }
    webrtcStream.stopCameraStream(cameraId);
    res.status(200).json({ success: true, message: "Stop requested" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const webRTCStreamStatus = async (req, res) => {
  try {
    const { cameraId } = req.body;
    if (!cameraId) {
      return res.status(400).json({ success: false, message: "cameraId is required" });
    }
    const status = webrtcStream.getStreamStatus(cameraId);
    res.status(200).json({ success: true, data: status });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = { camStream, camControll, setpreset, startWebRTCStream, stopWebRTCStream, webRTCStreamStatus };
