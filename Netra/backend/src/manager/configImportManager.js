const {
  importChannels,
  importZones,
  ImportValidationError,
} = require("../controllers/configImportController");

const sendError = (res, error) => {
  if (error instanceof ImportValidationError) {
    return res
      .status(400)
      .json({ success: false, message: error.message, errors: error.errors });
  }
  return res.status(400).json({ success: false, message: error.message });
};

const loadChannelConfiguration = async (req, res) => {
  try {
    const result = await importChannels(req.body);
    res.status(200).json({
      success: true,
      message: `Channel configuration loaded: ${result.created} added, ${result.updated} updated`,
      ...result,
    });
  } catch (error) {
    console.error("Failed to load channel configuration:", error);
    sendError(res, error);
  }
};

const loadZoneConfiguration = async (req, res) => {
  try {
    const result = await importZones(req.body);
    res.status(200).json({
      success: true,
      message: `Zone configuration loaded: ${result.created} added, ${result.updated} updated`,
      ...result,
    });
  } catch (error) {
    console.error("Failed to load zone configuration:", error);
    sendError(res, error);
  }
};

module.exports = {
  loadChannelConfiguration,
  loadZoneConfiguration,
};
