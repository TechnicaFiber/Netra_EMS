const Modbus = require("modbus-serial");
const HumiditySensor = require("../models/humiditySensor");
const sequelize = require("./../config/database");
const { comparisonOperators } = require("../enums/comparisonOperators");
const HumidityAlarm = require("../models/humidityAlarm");
const { Op, gte } = require("sequelize");
const { AlarmTimeline, Camera } = require("../models/index");
const DeviceCameraMapping = require("../models/deviceCamereMapping");
const { controllCamera } = require("../camera/ptz");
const { emitAlarmCameraPopup, emitNotification, emitAlarmTriggered, emitLatestAlarmCameraPopup } = require("../socket/socketManager");
const CameraPresets = require("../models/cameraPresets");
const { sendHumidityAlarmEmail } = require("../emailservice/emailcontroller");
const { listAlarmDetails } = require("../controllers/alarmController");
const { triggerHooter } = require("../utils/hooterService");
// Function to read temperature and humidity from a sensor
async function readFromSensor(sensor) {
  return new Promise((resolve, reject) => {
    const client = new Modbus();
    client
      .connectTCP(sensor.ip, { port: sensor.port })
      .then(async () => {
        console.log(
          `Sensor: ${sensor.name} in ${sensor.ip}:${sensor.port} is successfully connected!`
        );
        return await client.readHoldingRegisters(1, 10);
      })
      .then((data) => {
        let tempRaw = data.data[0];
        let humidityRaw = data.data[1];
        let temperature = tempRaw / 10.0;
        let humidity = humidityRaw / 10.0;
        let temperatureAlarm = compare(
          temperature,
          sensor.temperatureThreshold,
          sensor.temperatureCompare
        );
        let humidityAlarm = compare(
          humidity,
          sensor.humidityThreshold,
          sensor.humidityCompare
        );
        console.log(
          `Temperature: ${temperature} °C, Humidity: ${humidity} % RH`
        );
        resolve({
          temperature,
          humidity,
          isOnline: true,
          temperatureAlarm,
          humidityAlarm,
        });
      })
      .catch((err) => {
        console.error(`Error reading from sensor ${sensor.name}:`, err);
        resolve({
          temperature: null,
          humidity: null,
          isOnline: false,
          temperatureAlarm: false,
          humidityAlarm: false,
        });
      })
      .finally(async () => {
        console.log(
          `Sensor: ${sensor.name} in ${sensor.ip}:${sensor.port} is disconnected!`
        );
        await client.close();
      });
  });
}

// Function to fetch all humidity sensors and read data
async function fetchAndReadHumiditySensors() {
  try {
    const sensors = await HumiditySensor.findAll({
      where: { isDeleted: false },
    });
    for (const sensor of sensors) {
      try {
        const {
          temperature,
          humidity,
          isOnline,
          temperatureAlarm,
          humidityAlarm,
        } = await readFromSensor(sensor);
        await sensor.update({
          latestTemperature: temperature,
          latestHumidity: humidity,
          isOnline,
          temperatureAlarm,
          humidityAlarm,
        });
        if (temperatureAlarm) {
          await saveAlarm("temperature", temperature, sensor.id,sensor.name);
        }
//          else {
//   await updateDeviceCameraMapping(sensor.id, false); // mark latestAlarm = false
// }
        if (humidityAlarm) {
          await saveAlarm("humidity", humidity, sensor.id,sensor.name);
        }
//         else {
//   await updateDeviceCameraMapping(sensor.id, false); // mark latestAlarm = false
// }
//  emitNotification();
  // listAlarmDetails()
      } catch (err) {
        console.error(
          `Failed to read and update sensor ${sensor.name}: ${err.message}`
        );
      }
    }
  } catch (err) {
    console.error(`Error fetching sensors: ${err}`);
  } 
}
async function updateDeviceCameraMapping(sensorId, latestAlarmStatus) {
  try {

    const existingMapping = await DeviceCameraMapping.findAll({
        where: { humiditysensorId: sensorId, latestAlarm: true },
      });
if (existingMapping.length > 0) {
    await DeviceCameraMapping.update(
      { latestAlarm: latestAlarmStatus },
      { where: { humiditysensorId: sensorId } }
    );
    console.log(
      `Updated deviceCameraMapping for sensorId ${sensorId} → latestAlarm: ${latestAlarmStatus}`
    );
  }
  } catch (error) {
    console.error("Error updating deviceCameraMapping:", error.message);
  }
}


function compare(value, threshold, operator) {
  switch (operator) {
    case comparisonOperators.GT:
      return value > threshold;
    case comparisonOperators.GTE:
      return value >= threshold;
    case comparisonOperators.LT:
      return value < threshold;
    case comparisonOperators.LTE:
      return value <= threshold;
    default:
      throw new Error(`Unsupported operator: ${operator}`);
  }
}

async function saveAlarm(alarmType, alarmValue, humiditysensorId,sensorName) {
  try {
    // Find if there's an existing alarm of the same type for the current day
    const existingAlarm = await HumidityAlarm.findOne({
      where: {
        alarmType,
        humiditysensorId,
        createdAt: {
          [Op.gte]: new Date().setHours(0, 0, 0, 0), // Same day
        },
      },
      order: [["createdAt", "DESC"]],
    });

    if (existingAlarm) {
      // Compare the alarm values, and create new if the new one is higher
      if (alarmValue > existingAlarm.alarmValue || alarmValue < existingAlarm.alarmValue ) {
        const newAlarm = await HumidityAlarm.create({
          alarmType,
          alarmValue,
          humiditysensorId,
        });
        await AlarmTimeline.create({
          humidityalarmId: newAlarm.id,
          alarmStatus: "Pending",
        });
        console.log(
          `New higher alarm saved: ${alarmType} alarm for sensor ${humiditysensorId} with value ${alarmValue}`
        );
        emitAlarmTriggered();
      } else {
        console.log(
          `No update needed: Existing alarm for sensor ${humiditysensorId} has a higher or equal value ${existingAlarm.alarmValue}`
        );
      }
    } else {
      // No existing alarm or new day, create a new record
      const newAlarm = await HumidityAlarm.create({
        alarmType,
        alarmValue,
        humiditysensorId,
      });
      await AlarmTimeline.create({
        humidityalarmId: newAlarm.id,
        alarmStatus: "Pending",
      });
      console.log(
        `New alarm saved: ${alarmType} alarm for sensor ${humiditysensorId} with value ${alarmValue}`
      );
      await triggerHooter({ humiditySensorId:humiditysensorId });
      await sendHumidityAlarmEmail({alarmType,alarmValue,sensorName})
      const mappedCamera = await DeviceCameraMapping.findOne({
        where: { humiditysensorId },
        include: [
          {
            model: Camera,
          },
          {
                model: CameraPresets,
                attributes: ["presetId"],
              },
        ],
      });
      if (mappedCamera) {
        const data = {
          cameraId: mappedCamera.cameraId,
          action: "start",
          channel: mappedCamera.Camera.channel,
          code: "GotoPreset",
          arg1: 0,
          arg2: mappedCamera.CameraPreset.presetId || 0,
          arg3: 0,
        };
        if(mappedCamera.camera.ptz == true){
       try {
               await controllCamera(data);
               } catch (error) {
       console.log( "PTZ failed for camera ", error)
               }
        }
        emitAlarmCameraPopup(mappedCamera.cameraId);
        emitLatestAlarmCameraPopup(mappedCamera.cameraId);
      }
      emitAlarmTriggered();
    }
  } catch (err) {
    console.error(`Error saving alarm for sensor ${humiditysensorId}: ${err}`);
  }
}

module.exports = { fetchAndReadHumiditySensors };
