const Camera = require("../models/camera");
const { Op } = require("sequelize");
const CameraDetails = require("../models/cameraDetail");
const CameraPresets = require("../models/cameraPresets");
const CameraGroup = require("../models/cameraGroup");
const CameraView  = require("../models/cameraView");

async function createCamera(data) {
  try {
  
    const camerasData = data.map((data) => {
      const link = `http://${data.ip}`;
      return { ...data, link };
    });
    const cameraDataArray = Array.isArray(data) ? data : [data];
    const cameras = await Camera.bulkCreate(camerasData);
    const { nvrId } = cameraDataArray[0];

    const cameraDetails = await CameraDetails.findOne({
      where: { id: nvrId },
    });

    if (!cameraDetails) {
      throw new Error("CameraDetails (NVR) not found");
    }
    if (cameraDetails.type.toLowerCase() === "camera") {
      return { cameras, message: "Camera added successfully" };
    } else if (cameraDetails.type.toLowerCase() === "nvr") {
      return { cameras, message: "NVR added successfully" };
    } else {
      return { cameras, message: "Device added successfully" };
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function updateCamera(camerasData) {
  try {
    const updatePromises = camerasData.map((camera) => {
      return Camera.upsert(camera); // Upsert will update if the ID exists, or create a new record if not
    });

    await Promise.all(updatePromises);
    console.log("Camera records have been updated/created successfully.");
    return updatePromises;
  } catch (error) {
    console.error("Failed to edit Camera:", error);
    throw new Error("Failed to edit Camera");
  }
}

async function removeCamera(cameraId) {
  try {
    const cameraToDelete = await Camera.findByPk(cameraId);
    if (!cameraToDelete || cameraToDelete.isDeleted) {
      throw new Error("Camera not found");
    }
    const cameraDetailId = cameraToDelete.nvrId;
    const updatechannel = await CameraDetails.findByPk(cameraDetailId);
    const channelCount = updatechannel.channelCount - 1;
    await cameraToDelete.update({ isDeleted: true, roomId: null });
    await updatechannel.update({ channelCount: channelCount });
    return cameraToDelete;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to delete Camera");
  }
}

async function listCamera() {
  try {
    const whereCondition = {
      isDeleted: false,
    };

    const allCameras = await CameraDetails.findAll({
      where: whereCondition,
      include: [
        {
          model: Camera,
          required: false,
          where: whereCondition,
          exclude: ["createdAt", "updatedAt"],
          include : [{
            model:CameraPresets,
            exclude: ["createdAt", "updatedAt"],
            separate: true,
            order : [["presetId", "ASC"]]
          }
          ]
        },
      ],
      order  : [["createdAt", "ASC"]]
    });
    console.log(allCameras);

    return allCameras;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Cameras");
  }
}

async function infoCamera(cameraId) {
  try {
    const cameraInfo = await Camera.findOne({
      where: {
        id: cameraId,
        isDeleted: false,
      },
      attributes: {
        exclude: ["isDeleted", "createdAt", "updatedAt"],
      },
    });

    if (!cameraInfo) {
      throw new Error("Camera not found");
    }

    return cameraInfo;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get Camera info");
  }
}

async function createNvrOrCamera(data) {
  try {
     const duplicateName = await CameraDetails.findOne({
      where: { name: data.name, isDeleted: false }
    });
    if (duplicateName) {
      throw new Error("Name is already used");
    }

    const duplicateIpPort = await CameraDetails.findOne({
      where: { ip: data.ip, port: data.port, isDeleted: false }
    });
    if (duplicateIpPort) {
      throw new Error("IP and Port are already used");
    }

    const createNvr = await CameraDetails.create(data);
    return createNvr;
  } catch (error) {
    console.log(error);
    throw error;
  }
}

async function updateNvrOrCamera(id, data) {
  try {
    const current = await CameraDetails.findByPk(id);
    if (!current) {
      throw new Error("No NVR/Camera found with the specified ID.");
    }

    if (data.name && data.name !== current.name) {
      const duplicateName = await CameraDetails.findOne({
        where: {
          name: data.name,
          isDeleted: false,
          id: { [Op.ne]: id }
        }
      });
      if (duplicateName) {
        throw new Error("Name is already used");
      }
    }

    if (
      (data.ip && data.ip !== current.ip) ||
      (data.port && data.port !== current.port)
    ) {
      const duplicateIpPort = await CameraDetails.findOne({
        where: {
          ip: data.ip ?? current.ip,
          port: data.port ?? current.port,
          isDeleted: false,
          id: { [Op.ne]: id }
        }
      });
      if (duplicateIpPort) {
        throw new Error("IP and Port are already used");
      }
    }

    await CameraDetails.update(data, { where: { id } });

    if (data.ip && data.ip !== current.ip) {
      const cameras = await Camera.findAll({ where: { nvrId: id } });
      for (const camera of cameras) {
        await camera.update({ link: `http://${data.ip}` });
      }
    }

    console.log("NVR/Camera updated successfully:", id);
    return { success: true, message: "NVR/Camera updated successfully." };
  } catch (error) {
    console.error("Error updating NVR/Camera:", error.message);
    throw error;
  }
}

async function removeNvrOrCamera(id) {
  try {
    const cameraDetail = await CameraDetails.findOne({
      where: { id, isDeleted: false },
      attributes: ["id", "type"],
    });

    if (!cameraDetail) {
      throw new Error("No NVR/Camera found to delete.");
    }
    const deletedNvrOrCamera = await CameraDetails.update(
      { isDeleted: true },
      { where: { id: id } }
    );

    // Cascade to every channel under this device -- without this, a
    // channel's Camera row stays isDeleted:false forever (only its parent
    // CameraDetails got marked deleted), so it keeps showing up anywhere
    // that lists cameras by Camera.isDeleted alone (e.g. the Crowd
    // Counting camera picker), even though the device itself was removed.
    // Mirrors what removeCamera() already does for a single channel.
    await Camera.update(
      { isDeleted: true, roomId: null },
      { where: { nvrId: id } }
    );

      let message = "Deleted successfully";

    if (cameraDetail.type?.toLowerCase() === "nvr") {
      message = "NVR deleted successfully";
    } else if (cameraDetail.type?.toLowerCase() === "camera") {
      message = "Camera deleted successfully";
    }

    console.log("NVR/Camera soft deleted successfully:", id);
     return {
      success: true,
      message,
    };
  } catch (error) {
    console.error("Error deleting NVR/Camera:", error.message);
    throw error;
  }
}

async function addCameraGroup(data) {
  try {
   const {groupName, cameraId} = data
    const existingGroup = await CameraGroup.findOne({
      where: { name: groupName }
    });

    if (existingGroup) {
      throw new Error(`Camera group with name '${groupName}' already exists.`);
    }

    const group = await CameraGroup.create({ name: groupName });

    await Camera.update(
      { groupId: group.id },
      { where: { id: cameraId } }
    );

    return group

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function updateCameraGroup(data) {
  try {
   const { groupName, cameraId: cameraIds, groupId } = data;

    if (!groupName || !Array.isArray(cameraIds) || !groupId) {
      throw new Error("Missing or invalid input data.");
    }

    const duplicateGroup = await CameraGroup.findOne({
      where: {
        name: groupName,
        id: { [Op.ne]: groupId },
      },
    });

    if (duplicateGroup) {
      throw new Error(`Another group already exists with name '${groupName}'`);
    }

    const group = await CameraGroup.findByPk(groupId);
    if (!group) {
      throw new Error(`Group with ID ${groupId} not found`);
    }

    group.name = groupName;
    await group.save();

    await Camera.update(
      { groupId: null },
      {
        where: {
          groupId: groupId,
          id: { [Op.notIn]: cameraIds }
        }
      }
    );

    await Camera.update(
      { groupId: groupId },
      {
        where: {
          id: cameraIds
        }
      }
    );

    const remainingCameras = await Camera.count({
    where: { groupId: groupId },
  });

  if (remainingCameras === 0) {
    await group.destroy(); // delete the group
    console.log(`Group with ID ${groupId} deleted as it has no cameras.`);
  }

  } catch (error) {
    throw error;
  }
}

async function removeCameraGroup(data) {
  try {
    const {groupId} = data
 const group = await CameraGroup.findByPk(groupId);
    if (!group) {
      throw new Error(`Group with ID ${groupId} not found`);
    }
await Camera.update(
        { groupId: null },
        { where: { groupId: groupId } }
      );

      // Delete the group
      await group.destroy();

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function addCameraView(data) {
  try {
   const {viewName, cameraId,gridView} = data
    const existingView = await CameraView.findOne({
      where: { name: viewName }
    });

    if (existingView) {
      throw new Error(`View with name '${viewName}' already exists.`);
    }

    const view = await CameraView.create({ name: viewName,cameraOrder:cameraId ,gridView});

    await Camera.update(
      { viewId: view.id },
      { where: { id: cameraId } }
    );

    return view

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function removeCameraview(data) {
  try {
    const {viewId} = data
 const view = await CameraView.findByPk(viewId);
    if (!view) {
      throw new Error(`View with ID ${viewId} not found`);
    }
await Camera.update(
        { viewId: null },
        { where: { viewId: viewId } }
      );

      // Delete the group
      await view.destroy();

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function getCameraGroup() {
  try {
   const groups = await CameraGroup.findAll({
      include: [
        {
          model: Camera,
         attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
      include : [{
            model:CameraPresets,
            exclude: ["createdAt", "updatedAt"],
            separate: true,
            order : [["presetId", "ASC"]]
          }
          ]
        },
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
      order: [['createdAt', 'ASC']],
    });

    return groups;

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function getCameraView() {
  try {
    const view = await CameraView.findAll({
      include: [
        {
          model: Camera,
          attributes: ['id', 'name'], // add more fields as needed
        },
      ],
      attributes: {
        exclude: ["createdAt", "updatedAt"],
      },
      order: [['createdAt', 'ASC']],
    });

    return view;

  } catch (error) {
    console.error('Error assigning cameras to group:', error);
    throw error;
  }
}

async function listCameramonitor() {
  try {
   const allCameras = await CameraDetails.findAll({
      where: {
        isDeleted: false,
        [Op.or]: [
          // Case 1: type = camera and no CameraGroup
          {
            type: "Camera",
            "$Cameras.groupId$": null, 
          },
          // Case 2: type = nvr (always include)
          { type: "nvr" },
        ],
      },
      include: [
        {
          model: Camera,
          as: "Cameras", // alias auto from hasMany association
          required: false,
          where: { isDeleted: false },
          attributes: { exclude: ["createdAt", "updatedAt"] },
          include: [
            {
              model: CameraGroup,
              required: false,
              attributes: ["id", "name"],
            },
            {
              model: CameraPresets,
              attributes: { exclude: ["createdAt", "updatedAt"] },
              separate: true,
              order: [["presetId", "ASC"]],
            },
          ],
        },
      ],
      order: [["createdAt", "ASC"]],
    });

    return allCameras;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Cameras");
  }
}
module.exports = {
  createCamera,
  updateCamera,
  removeCamera,
  listCamera,
  infoCamera,
  createNvrOrCamera,
  updateNvrOrCamera,
  removeNvrOrCamera,
  addCameraGroup,
  updateCameraGroup,
  removeCameraGroup,
  getCameraGroup,
  addCameraView,
  removeCameraview,
  getCameraView,
  listCameramonitor
};
