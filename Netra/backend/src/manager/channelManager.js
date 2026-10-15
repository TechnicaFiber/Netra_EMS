const {
  createChannel,
  updateChannel,
  listChannel,
  removeChannel,
  channelInfo,
  listFilterChannel,
  createChannelCoordinates,
  fetchChannelCoordinates,
} = require("../controllers/channelController");

const addChannel = async (req, res) => {
  try {
    const channel = await createChannel(req.body);
    res
      .status(200)
      .json({
        success: true,
        message: "Channel added successfully",
        channelId: channel.id,
      });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editChannel = async (req, res) => {
  try {
    const { id: channelId, ...remainingData } = req.body;
    await updateChannel(channelId, remainingData, req.body);
    res
      .status(200)
      .json({ success: true, message: "Channel updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getChannelInfo = async (req, res) => {
  try {
    const channelId = req.body.id;
    const channel = await channelInfo(channelId);
    res.status(200).json({ success: true, data: channel });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllChannel = async (req, res) => {
  try {
    const allChannel = await listChannel(req.body);
    res.status(200).json({ success: true, data: allChannel });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteChannel = async (req, res) => {
  try {
    const channelId = req.body.id;
    await removeChannel(channelId);
    res
      .status(200)
      .json({ success: true, message: "Channel deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllFilterChannel = async (req, res) => {
  try {
    const allChannel = await listFilterChannel(req.body);
    res.status(200).json({ success: true, data: allChannel });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addChannelCordinates = async (req, res) => {
  try {
    await createChannelCoordinates(req.body);
    res
      .status(200)
      .json({
        success: true,
        message: "Channel Cordinates created successfully",
      });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getChannelCordinates = async (req, res) => {
  try {
    const coordinates = await fetchChannelCoordinates(req.body);
    res.status(200).json({ success: true, data: coordinates });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  addChannel,
  editChannel,
  getChannelInfo,
  getAllChannel,
  deleteChannel,
  getAllFilterChannel,
  addChannelCordinates,
  getChannelCordinates,
};
