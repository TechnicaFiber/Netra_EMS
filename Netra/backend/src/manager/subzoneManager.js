const {
  createSubzone,
  updateSubzone,
  listSubzone,
  removeSubzone,
  subzoneInfo,
  listFilterSubzone,
} = require("../controllers/subzoneController");

const addSubzone = async (req, res) => {
  try {
    const subzone = await createSubzone(req.body);
    res
      .status(200)
      .json({
        success: true,
        message: "Subzone added successfully",
        subzoneId: subzone.id,
      });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const editSubzone = async (req, res) => {
  try {
    const { id: subzoneId, ...remainingData } = req.body;
    await updateSubzone(subzoneId, remainingData, req.body);
    res
      .status(200)
      .json({ success: true, message: "Subzone updated successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getSubzoneInfo = async (req, res) => {
  try {
    const subzoneId = req.body.id;
    const subzone = await subzoneInfo(subzoneId);
    res.status(200).json({ success: true, data: subzone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllSubzone = async (req, res) => {
  try {
    const allSubzone = await listSubzone(req.body);
    res.status(200).json({ success: true, data: allSubzone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const deleteSubzone = async (req, res) => {
  try {
    const subzoneId = req.body.id;
    await removeSubzone(subzoneId);
    res
      .status(200)
      .json({ success: true, message: "Subzone deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllFilterSubzone = async (req, res) => {
  try {
    const allSubzone = await listFilterSubzone(req.body);
    res.status(200).json({ success: true, data: allSubzone });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

module.exports = {
  addSubzone,
  editSubzone,
  getSubzoneInfo,
  getAllSubzone,
  deleteSubzone,
  getAllFilterSubzone,
};
