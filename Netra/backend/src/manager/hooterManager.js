const {
  createHooter,
  updateHooter,
  removeHooter,
  listHooter,
  hooterInfo,
  hooterMute,
} = require("../controllers/hooterController");


const addHooter = async (req, res) => {
  try {
    const hooter = await createHooter(req.body);

    res.status(200).json({
      success: true,
      message: "Hooter added successfully",
      hooterId: hooter.id,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};


const editHooter = async (req, res) => {
  try {
    // const { id: hooterId, ...remainingData } = req.body;

    await updateHooter(req.body);

    res.status(200).json({
      success: true,
      message: "Hooter updated successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};


const getHooterInfo = async (req, res) => {
  try {
    const hooterId = req.body.id;

    const hooter = await hooterInfo(hooterId);

    res.status(200).json({
      success: true,
      data: hooter,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};


const getAllHooter = async (req, res) => {
  try {
    const hooters = await listHooter();

    res.status(200).json({
      success: true,
      data: hooters,
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};


const deleteHooter = async (req, res) => {
  try {
    const hooterId = req.body.id;

    await removeHooter(hooterId);

    res.status(200).json({
      success: true,
      message: "Hooter deleted successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const hooterOff = async (req, res) => {
  try {
    const hooterId = req.body.id;

    await hooterMute(hooterId);

    res.status(200).json({
      success: true,
      message: "Hooter Muted successfully",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  addHooter,
  editHooter,
  getHooterInfo,
  getAllHooter,
  deleteHooter,
  hooterOff
};