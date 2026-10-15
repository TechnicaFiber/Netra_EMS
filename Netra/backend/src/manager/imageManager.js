const {
  uploadHandler,
  deleteImageHandler,
} = require("../controllers/imageController");

const uploadImage = async (req, res) => {
  try {
    console.log("upload image manager");
    await uploadHandler(req);
    res.json({ success: true, message: "Image uploaded successfully" });
  } catch (error) {
    console.error("Error uploading image:", error);
    res.status(500).json({ success: false, message: "Failed to upload image" });
  }
};

const deleteImage = async (req, res) => {
  try {
    console.log("upload image manager");
     await deleteImageHandler(req);
    res.json({ success: true, message: "Image Deleted successfully" });
  } catch (error) {
    console.error("Error uploading image:", error);
    res.status(500).json({ success: false, message: "Failed to delete image" });
  }
};

module.exports = {
  uploadImage,
  deleteImage,
};
