const { healthCheck } = require("../controllers/healthCheckController");

const gethealthCheck = async (req, res) => {
  try {
    const status = await healthCheck(req.body);
    res.status(200).json({success: true,message: "Server is Up",data : status
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const handshake = async (req, res) => {
  try {
    res.status(200).json({success: true,message: "Server is Up",
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
    gethealthCheck,
    handshake
}