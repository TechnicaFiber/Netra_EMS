const sequelize = require("../config/database");
const { Op } = require("sequelize");
const Room = require("../models/room");
const Page = require("../models/page");
const Line = require("../models/line");
const {
  HumiditySensor,
  SmokeSensor,
  Camera,
  Zone,
  Channel,
  Dts,
  loopCard,
  SmokePanel,
} = require("../models/index");
const {
  getHumiditySensorData,
  getCameraData,
  getSmokePanelData,
  findZonesFromLines,
} = require("../utils/roomUtils");

async function createRoom(payload) {
  const transaction = await sequelize.transaction();
  const updateTransaction = await sequelize.transaction();

  try {
    const { building, floor, room, sensors } = payload;

    // Validate building, floor, and room
    const buildingPage = await Page.findOne(
      { where: { id: building } },
      { transaction }
    );
    const floorPage = await Page.findOne(
      { where: { id: floor } },
      { transaction }
    );
    const roomPage = await Page.findOne(
      { where: { id: room } },
      { transaction }
    );

    if (!buildingPage || !floorPage || !roomPage) {
      throw new Error("Invalid building, floor, or room ID");
    }

    const existingRoom = await Room.findOne({
      where: {
        room,
        isDeleted: false,
      },
      transaction,
    });

    if (existingRoom) {
      throw new Error("Room already added");
    }

    // Create Room
    const newRoom = await Room.create(
      {
        building,
        floor,
        room,
      },
      { transaction }
    );

    // Commit the transaction to ensure the room is created
    await transaction.commit();

    // Parse sensors array and associate sensors with the room
    for (const sensor of sensors) {
      switch (sensor.type) {
        case "Humidity Sensor":
          await HumiditySensor.update(
            { roomId: newRoom.id },
            { where: { id: sensor.id }, transaction: updateTransaction }
          );
          break;
        case "Smoke Sensor":
          await SmokeSensor.update(
            { roomId: newRoom.id },
            { where: { id: sensor.id }, transaction: updateTransaction }
          );
          break;
        case "Camera Sensor":
          await Camera.update(
            { roomId: newRoom.id },
            { where: { id: sensor.id }, transaction: updateTransaction }
          );
          break;
        default:
          console.warn(`Unknown sensor type: ${sensor.type}`);
      }
    }

    // Commit the sensor updates transaction
    await updateTransaction.commit();

    console.log("Room and sensor IDs added successfully!");
    return true;
  } catch (error) {
    // Rollback the transactions in case of an error
    if (transaction) await transaction.rollback();
    if (updateTransaction) await updateTransaction.rollback();

    console.error("Error adding room with sensor IDs:", error);
    throw error;
  }
}

async function updateRoom(roomId, newRoomData) {
  const transaction = await sequelize.transaction();
  try {
    const room = await Room.findOne({
      where: { id: roomId, isDeleted: false },
      include: [
        {
          model: HumiditySensor,
          required: false,
          where: { isDeleted: false },
          attributes: ["id"],
        },
        {
          model: SmokeSensor,
          required: false,
          where: { isDeleted: false },
          attributes: ["id"],
        },
        {
          model: Camera,
          required: false,
          where: { isDeleted: false },
          attributes: ["id"],
        },
      ],
      transaction,
    });
    if (!room) {
      throw new Error("Room not found");
    }

    const existingRoom = await Room.findOne({
    where: {
      room: newRoomData.room,
      isDeleted: false,
      id: {
        [Op.ne]: roomId, // exclude current room
      },
    },
    transaction,
  });

  if (existingRoom) {
    throw new Error("Room already added");
  }

    room.building = newRoomData.building || room.building;
    room.floor = newRoomData.floor || room.floor;
    room.room = newRoomData.room || room.room;
    await room.save({ transaction });

    const currentHumiditySensorIds = room.HumiditySensors.map(
      (sensor) => sensor.id
    );
    const currentSmokeSensorIds = room.SmokeSensors.map((sensor) => sensor.id);
    const currentCameraIds = room.Cameras.map((sensor) => sensor.id);
    const newHumiditySensorIds = newRoomData.sensors
      .filter((sensor) => sensor.type === "Humidity Sensor")
      .map((sensor) => sensor.id);
    const newSmokeSensorIds = newRoomData.sensors
      .filter((sensor) => sensor.type === "Smoke Sensor")
      .map((sensor) => sensor.id);
    const newCameraIds = newRoomData.sensors
      .filter((sensor) => sensor.type === "Camera Sensor")
      .map((sensor) => sensor.id);

    const sensorsToAdd = {
      humidity: newHumiditySensorIds.filter(
        (id) => !currentHumiditySensorIds.includes(id)
      ),
      smoke: newSmokeSensorIds.filter(
        (id) => !currentSmokeSensorIds.includes(id)
      ),
      camera: newCameraIds.filter((id) => !currentCameraIds.includes(id)),
    };
    const sensorsToRemove = {
      humidity: currentHumiditySensorIds.filter(
        (id) => !newHumiditySensorIds.includes(id)
      ),
      smoke: currentSmokeSensorIds.filter(
        (id) => !newSmokeSensorIds.includes(id)
      ),
      camera: currentCameraIds.filter((id) => !newCameraIds.includes(id)),
    };

    if (sensorsToAdd.humidity.length > 0) {
      await HumiditySensor.update(
        { roomId },
        { where: { id: { [Op.in]: sensorsToAdd.humidity } }, transaction }
      );
    }
    if (sensorsToAdd.smoke.length > 0) {
      await SmokeSensor.update(
        { roomId },
        { where: { id: { [Op.in]: sensorsToAdd.smoke } }, transaction }
      );
    }
    if (sensorsToAdd.camera.length > 0) {
      await Camera.update(
        { roomId },
        { where: { id: { [Op.in]: sensorsToAdd.camera } }, transaction }
      );
    }

    if (sensorsToRemove.humidity.length > 0) {
      await HumiditySensor.update(
        { roomId: null },
        { where: { id: { [Op.in]: sensorsToRemove.humidity } }, transaction }
      );
    }
    if (sensorsToRemove.smoke.length > 0) {
      await SmokeSensor.update(
        { roomId: null },
        { where: { id: { [Op.in]: sensorsToRemove.smoke } }, transaction }
      );
    }
    if (sensorsToRemove.camera.length > 0) {
      await Camera.update(
        { roomId: null },
        { where: { id: { [Op.in]: sensorsToRemove.camera } }, transaction }
      );
    }

    await transaction.commit();
    return {
      message: "Room updated successfully",
      roomId,
      sensorsAdded: sensorsToAdd,
      sensorsRemoved: sensorsToRemove,
    };
  } catch (error) {
    await transaction.rollback();
    console.error(error);
    throw error;
  }
}

async function removeRoom(roomId) {
  const transaction = await sequelize.transaction();
  try {
    const room = await Room.findByPk(roomId, { transaction });
    if (!room) {
      throw new Error("Room not found");
    }
    await HumiditySensor.update(
      { roomId: null },
      { where: { roomId }, transaction }
    );
    await SmokeSensor.update(
      { roomId: null },
      { where: { roomId }, transaction }
    );
    await Camera.update({ roomId: null }, { where: { roomId }, transaction });
    await room.update({ isDeleted: true }, { transaction });
    await transaction.commit();
    return true;
  } catch (error) {
    await transaction.rollback();
    console.error("Error removing room:", error);
    throw new Error("Failed to remove the room");
  }
}

async function listRoom() {
  try {
    const commonAttribute = ["id"];
    const rooms = await Room.findAll({
      where: { isDeleted: false },
      attributes: commonAttribute,
      include: [
        {
          required: false,
          model: HumiditySensor,
          where: { isDeleted: false },
          attributes: commonAttribute,
        },
        {
          required: false,
          model: SmokeSensor,
          where: { isDeleted: false },
          attributes: commonAttribute,
        },
        {
          required: false,
          model: Camera,
          where: { isDeleted: false },
          attributes: commonAttribute,
        },
        {
          model: Page,
          required: false,
          as: "buildingName",
          attributes: ["id", "name"],
        },
        {
          model: Page,
          required: false,
          as: "floorName",
          attributes: ["id", "name"],
        },
        {
          model: Page,
          as: "roomName",
          required: false,
          attributes: ["id", "name"],
          include: [
            {
              model: Line,
              as: "lines",
              required: false,
              attributes: ["forwardChannelId","reverseChannelId" , "zoneId"],
            },
          ],
        },
      ],
    });
    return rooms.map((room) => {
      return {
        id: room.id,
        buildingName: room.buildingName ? room.buildingName.name : null,
        floorName: room.floorName ? room.floorName.name : null,
        roomName: room.roomName ? room.roomName.name : null,
        humiditySensorsCount: room.HumiditySensors.length || 0,
        smokeSensorsCount: room.SmokeSensors.length || 0,
        camerasCount: room.Cameras.length || 0,
        OFCAvailable: room?.roomName?.lines?.some(
          (line) => line.forwardChannelId || line.zoneId || line.reverseChannelId
        ),
      };
    });
  } catch (error) {
    console.log(error);
    throw new Error("Failed to fetch all Rooms");
  }
}

async function infoRoom(roomId) {
  try {
    const room = await Room.findOne({
      where: { id: roomId, isDeleted: false },
      include: [
        {
          model: HumiditySensor,
          required: false,
          where: { isDeleted: false },
          attributes: ["id", "name"],
        },
        {
          model: SmokeSensor,
          required: false,
          where: { isDeleted: false },
          attributes: ["id", "name"],
        },
        {
          model: Camera,
          required: false,
          where: { isDeleted: false },
          attributes: ["id", "name"],
        },
        {
          model: Page,
          as: "buildingName",
          required: false,
          attributes: ["id", "name"],
        },
        {
          model: Page,
          as: "floorName",
          required: false,
          attributes: ["id", "name"],
        },
        {
          model: Page,
          as: "roomName",
          required: false,
          attributes: ["id", "name"],
          include: [
            {
              model: Line,
              as: "lines",
              required: false,
              attributes: ["forwardChannelId","reverseChannelId" , "zoneId"],
            },
          ],
        },
      ],
    });

    if (!room) {
      throw new Error("Room not found");
    }

    const sensors = [
      {
        type: "Humidity Sensor",
        items: room.HumiditySensors.map((sensor) => ({
          name: sensor.name,
          id: sensor.id,
        })),
        expanded: true,
      },
      {
        type: "Smoke Sensor",
        items: room.SmokeSensors.map((sensor) => ({
          name: sensor.name,
          id: sensor.id,
        })),
        expanded: true,
      },
      {
        type: "Camera Sensor",
        items: room.Cameras.map((sensor) => ({
          name: sensor.name,
          id: sensor.id,
        })),
        expanded: true,
      },
    ].filter((sensorGroup) => sensorGroup.items.length > 0);

    const output = {
      id: room.id,
      building: room.buildingName ? room.buildingName.id : null,
      floor: room.floorName ? room.floorName.id : null,
      room: room.roomName ? room.roomName.id : null,
      buildingName: room.buildingName ? room.buildingName.name : null,
      floorName: room.floorName ? room.floorName.name : null,
      roomName: room.roomName ? room.roomName.name : null,
      sensors,
      OFCAvailable:
        room?.roomName?.lines?.some((line) => line.forwardChannelId || line.zoneId || line.reverseChannelId) ||
        false,
    };

    return output;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to fetch room information");
  }
}

async function tableRoom(roomId) {
  try {
    let roomWhereCondition = { isDeleted: false };
    if (roomId) {
      roomWhereCondition.id = roomId;
    }
    const commonAttribute = ["id", "name"];
    const excludedAttributes = ["createdAt"];
    const rooms = await Room.findAll({
      where: roomWhereCondition,
      attributes: ["id", "room"],
      include: [
        {
          model: HumiditySensor,
          required: false,
          where: { isDeleted: false },
          attributes: {
            exclude: excludedAttributes,
          },
        },
        {
          model: SmokeSensor,
          required: false,
          where: { isDeleted: false },
          include: [
            {
              model: loopCard,
              where: { isDeleted: false },
              required: false,
              attributes: ["loopCardId", "panelId"],
              include: [
                {
                  model: SmokePanel,
                  required: false,
                  where: { isDeleted: false },
                  attributes: {
                    exclude: [
                      "createdAt",
                      "updatedAt",
                      "isDeleted",
                      "ipAddress",
                      "port",
                    ],
                  },
                },
              ],
            },
          ],
        },
        {
          model: Camera,
          required: false,
          where: { isDeleted: false },
          attributes: [
            ...commonAttribute,
            "isOnline",
            "connectionType",
            // "averageTemp",
            // "maxTemp",
            // "minTemp",
          ],
        },
        { model: Page, as: "buildingName", attributes: commonAttribute },
        { model: Page, as: "floorName", attributes: commonAttribute },
        {
          model: Page,
  as: "roomName",
  attributes: commonAttribute,
  include: [
    {
      model: Line,
      as: "lines",
      attributes: ["id", "forwardPoints", "reversePoints"],
      include: [
        {
          model: Channel,
          as: "forwardChannel",
          attributes: ["id", "channelName"],
          where: { isDeleted: false },
          required: false,
          include: [
            {
              model: Dts,
              attributes: [
                "id",
                "dtsName",
                "connectionType",
                "status",
                "isOnline",
              ],
              where: { isDeleted: false },
            },
          ],
        },
        {
          model: Channel,
          as: "reverseChannel",
          attributes: ["id", "channelName"],
          where: { isDeleted: false },
          required: false,
          include: [
            {
              model: Dts,
              attributes: [
                "id",
                "dtsName",
                "connectionType",
                "status",
                "isOnline",
              ],
              where: { isDeleted: false },
            },
          ],
        },
      ],
    },
  ],
},
      ],
    });
    const roomsWithFireRakshak = await Promise.all(
      rooms.map(async (room) => {
        return {
          room: {
            id: room.id,
            pageId: room.room,
            buildingName: room?.buildingName?.name,
            floorName: room?.floorName?.name,
            roomName: room?.roomName?.name,
            humiditySensorsCount: room.HumiditySensors?.length || 0,
            smokeSensorsCount: room.SmokeSensors?.length || 0,
            camerasCount: room.Cameras?.length || 0,
          },
          humiditySensors: room.HumiditySensors? await Promise.all(
      room.HumiditySensors.map((humidity) => getHumiditySensorData(humidity))): [],
          smokePanels: getSmokePanelData(room?.SmokeSensors),
          cameras: room.Cameras?.map((camera) => getCameraData(camera)) || [],
          fireRakshak: (await findZonesFromLines(room?.roomName?.lines)) || {
            fibreBreaks: [],
            zones: [],
          },
        };
      })
    );
    return roomsWithFireRakshak;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to get Rooms");
  }
}

async function tableRoomDts(roomId) {
  try {
    let roomWhereCondition = { isDeleted: false };
    if (roomId) {
      roomWhereCondition.id = roomId;
    }
    const commonAttribute = ["id", "name"];
    const rooms = await Room.findAll({
  where: roomWhereCondition,
  attributes: ["id"],
  include: [
    {
      model: Page,
      as: "buildingName",
      attributes: commonAttribute,
    },
    {
      model: Page,
      as: "floorName",
      attributes: commonAttribute,
    },
    {
      model: Page,
      as: "roomName",
      attributes: commonAttribute,
      include: [
        {
          model: Line,
          as: "lines",
          attributes: ["id", "forwardPoints", "reversePoints"],
          include: [
            {
              model: Channel,
              as: "forwardChannel",
              attributes: ["id", "channelName"],
              where: { isDeleted: false },
              required: false,
              include: [
                {
                  model: Dts,
                  attributes: ["id", "dtsName", "connectionType", "status", "isOnline","version"],
                  where: { isDeleted: false },
                },
              ],
            },
            {
              model: Channel,
              as: "reverseChannel",
              attributes: ["id", "channelName"],
              where: { isDeleted: false },
              required: false,
              include: [
                {
                  model: Dts,
                  attributes: ["id", "dtsName", "connectionType", "status", "isOnline","version"],
                  where: { isDeleted: false },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});

    const roomsWithFireRakshak = await Promise.all(
      rooms.map(async (room) => {
        const { zones = [], fibreBreaks = [] } = await findZonesFromLines(
          room?.roomName?.lines
        );
        return {
          id: room.id,  
          buildingName: room?.buildingName?.name,
          floorName: room?.floorName?.name,
          roomName: room?.roomName?.name,
          fibreBreaks,
          zones,
        };
      })
    );
    return roomsWithFireRakshak;
  } catch (error) {
    console.log(error);
    throw new Error("Failed to get Rooms");
  }
}

async function listDtsForRoom(roomPageId) {
  try {
    const page = await Page.findByPk(roomPageId, {
      attributes: ["id"],
      include: [
        {
          model: Line,
          as: "lines",
          attributes: ["id"],
          include: [
            {
              model: Zone,
              attributes: ["id", "zoneName"],
              include: [
                {
                  model: Channel,
                  attributes: ["id", "channelName"],
                  include: [{ model: Dts, attributes: ["id", "dtsName"] }],
                },
              ],
            },
          ],
        },
      ],
    });

    if (!page) {
      throw new Error("Page not found");
    }
    const transformedData = [];
    page.lines.forEach((item) => {
      const { Zone } = item;
      const { zoneName, Channel } = Zone;
      const { id: channelId, channelName, Dt } = Channel;
      const { id: dtsId, dtsName } = Dt;
      // Check if DTS with the same ID already exists in transformedData
      let dtsEntry = transformedData.find((entry) => entry.id === dtsId);
      if (!dtsEntry) {
        // If DTS entry doesn't exist, create a new one
        dtsEntry = {
          id: dtsId,
          dtsName: dtsName,
          channels: [],
        };
        transformedData.push(dtsEntry);
      }
      // Check if Channel with the same ID already exists in the DTS entry
      let channelEntry = dtsEntry.channels.find(
        (channel) => channel.id === channelId
      );
      if (!channelEntry) {
        // If Channel entry doesn't exist, create a new one
        channelEntry = {
          id: channelId,
          channelName: channelName,
          zones: [],
        };
        dtsEntry.channels.push(channelEntry);
      }
      // Add Zone information to the Channel entry
      channelEntry.zones.push({
        id: Zone.id,
        zoneName: zoneName,
      });
    });
    return transformedData;
  } catch (error) {
    console.error(error);
    throw new Error("Failed to get DTS for room");
  }
}

async function listCamerasForRoom() {
  try {
    const rooms = await Room.findAll({
      where: { isDeleted: false },
      attributes: ["id", "room"],
      include: [
        {
          model: Camera,
          attributes: ["id", "name", "link"],
          where: { isDeleted: false },
          required: true,
        },
        { model: Page, as: "roomName", attributes: ["id", "name"] },
      ],
    });

    const formattedRooms = rooms.map((room) => ({
      roomName: room?.roomName?.name || `Room ${room.id}`,
      cameras: room.Cameras.map((camera) => ({
        id: camera.id,
        cameraName: camera.name,
        link: camera.link,
      })),
    }));

    return formattedRooms;
  } catch (error) {
    console.error("Error fetching rooms with cameras:", error);
    throw error;
  }
}

module.exports = {
  createRoom,
  updateRoom,
  removeRoom,
  listRoom,
  infoRoom,
  tableRoom,
  listDtsForRoom,
  tableRoomDts,
  listCamerasForRoom,
};
