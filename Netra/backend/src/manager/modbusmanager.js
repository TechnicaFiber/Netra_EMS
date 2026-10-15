const { resetcontrol } = require("../controllers/modbusController");

const resetDTS = async (req, res) => {
  try {
    await resetcontrol(req.body, req.userId);
    res
      .status(200)
      .json({ success: true, message: "Reset control successful" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  resetDTS,
};
