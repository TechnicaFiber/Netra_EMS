const fs = require("fs").promises;
const path = require("path");
const Dts = require("../models/dts");
const Channel = require("../models/channel");
const Zone = require("../models/zone");
const Page = require("../models/page");
const { User } = require("../models");

async function uploadHandler(req) {
  const { dtsId, channelId, zoneId, pageId, userId } = req.body;

  try {
    console.log("uploadImageHandler");

    if (dtsId) {
      await processUpload(dtsId, req.file, Dts, "dts");
    } else if (channelId) {
      await processUpload(channelId, req.file, Channel, "channel");
    } else if (zoneId) {
      await processUpload(zoneId, req.file, Zone, "zone");
    } else if (pageId) {
      await processUpload(pageId, req.file, Page, "page");
    } else if (userId) {
      await processUpload(userId, req.file, User, "user");
    } else {
      throw new Error("Neither dtsId, channelId, zoneId, nor pageId provided");
    }
  } catch (error) {
    console.error("Error in uploadHandler:", error);
    throw error;
  } finally {
    // Always attempt to delete the temporary uploaded file
    if (req.file && req.file.path) {
      try {
        await removeFileIfExists(req.file.path);
      } catch (deleteError) {
        console.error("Error deleting temporary uploaded file:", deleteError);
      }
    }
  }
}

async function processUpload(id, file, Model, folder) {
  const destinationDir = path.join(__dirname, "../..", "uploads", folder);

const extension = path.extname(file.originalname);     // ".png"
const baseName = path.basename(file.originalname, extension); // "building"

const fileName = `${baseName}-${id}${extension}`;
const destinationPath = path.join(destinationDir, fileName);
  try {
    const entity = await Model.findByPk(id);
    if (!entity || entity.isDeleted) {
      throw new Error(`${Model.name} not found`);
    }

    await createDirectory(destinationDir);
    await moveFile(file.path, destinationPath);

    const imagePath = `/uploads/${folder}/${fileName}`;
    await updateImageUrl(Model, id, imagePath);
  } catch (error) {
    console.error(`Error processing upload for ${Model.name}:`, error);
    throw error;
  }
}

async function createDirectory(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    console.error("Error creating directory:", error);
    throw error;
  }
}

async function moveFile(sourcePath, destinationPath) {
  try {
    await fs.rename(sourcePath, destinationPath);
  } catch (error) {
    console.error("Error moving file:", error);
    throw error;
  }
}

async function removeFileIfExists(filePath) {
  try {
    await fs.access(filePath);
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Error removing file:", error);
    }
  }
}

async function deleteImageHandler(req) {
  const { dtsId, channelId, zoneId, pageId, userId } = req.body;

  try {
    if (dtsId) {
      await handleDeleteImage(dtsId, Dts, "dts");
    } else if (channelId) {
      await handleDeleteImage(channelId, Channel, "channel");
    } else if (zoneId) {
      await handleDeleteImage(zoneId, Zone, "zone");
    } else if (pageId) {
      await handleDeleteImage(pageId, Page, "page");
    } else if (userId) {
      await handleDeleteImage(userId, User, "user");
    } else {
      throw new Error("No valid ID provided for deletion");
    }

    return { success: true, message: "Image deleted successfully" };
  } catch (error) {
    console.error("Error in deleteImageHandler:", error);
    throw error;
  }
}

async function handleDeleteImage(id, Model, folder) {
  const entity = await Model.findByPk(id);
  if (!entity || entity.isDeleted) {
    throw new Error(`${Model.name} not found`);
  }

  if (!entity.imageUrl) {
    throw new Error("No image to delete");
  }

  const imagePath = path.join(__dirname, "../..", entity.imageUrl);
  await removeFileIfExists(imagePath);

  await Model.update({ imageUrl: null }, { where: { id } });
}

async function removeFileIfExists(filePath) {
  try {
    await fs.access(filePath);
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Error removing image file:", error);
      throw error;
    }
  }
}

async function updateImageUrl(Model, id, imageUrl) {
  try {
    await Model.update({ imageUrl }, { where: { id } });
  } catch (error) {
    console.error(`Error updating ${Model.name} imageUrl:`, error);
    throw error;
  }
}

module.exports = {
  uploadHandler,
  deleteImageHandler,
};
