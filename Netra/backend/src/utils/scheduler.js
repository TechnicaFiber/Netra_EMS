const schedule = require("node-schedule");
const { deleteoldtemperaturedata } = require("../manager/dtsManager");
const { fetchAndReadHumiditySensors } = require("../modbus/humiditySensorModbus");
const { readDataFromDevices } = require("../modbus/AllmodbusDataFetcher");
const readFromAllSmokeSensors = require("../modbus/smokeSensorModbus");
const fetchCameraTemperatureData = require("../camera/cameratemperature");
const { readDataFromDevicesRTU } = require("../modbus/RTUmodbusDataFetcher");
const { syncpresets } = require("../camera/onvif");
const { checkCameraStatus, updateHooterStatus } = require("../controllers/healthCheckController");


let isReadDevicesRunning = false;
let isHumidityRunning = false;
let isSmokeRunning = false;
let isCameraTempRunning = false;
let isRTURunning = false;
let isCameraStatusRunning = false;
let isHooterRunning = false;


schedule.scheduleJob("0 0 * * *", async () => {
  try {
    await deleteoldtemperaturedata();
  } catch (err) {
    console.error("deleteoldtemperaturedata error:", err);
  }
});


schedule.scheduleJob("*/5 * * * * *", async () => {
  if (isReadDevicesRunning) return;
  isReadDevicesRunning = true;

  try {
    await readDataFromDevices(3);
  } catch (err) {
    console.error("readDataFromDevices error:", err);
  }

  isReadDevicesRunning = false;
});


schedule.scheduleJob("*/5 * * * * *", async () => {
  if (isCameraTempRunning) return;
  isCameraTempRunning = true;

  try {
    await fetchCameraTemperatureData();
  } catch (err) {
    console.error("fetchCameraTemperatureData error:", err);
  }

  isCameraTempRunning = false;
});


schedule.scheduleJob("*/5 * * * * *", async () => {
  if (isRTURunning) return;
  isRTURunning = true;

  try {
    await readDataFromDevicesRTU(3);
  } catch (err) {
    console.error("readDataFromDevicesRTU error:", err);
  }

  isRTURunning = false;
});


schedule.scheduleJob("*/5 * * * * *", async () => {
  if (isCameraStatusRunning) return;
  isCameraStatusRunning = true;

  try {
    await checkCameraStatus();
  } catch (err) {
    console.error("checkCameraStatus error:", err);
  }

  isCameraStatusRunning = false;
});


schedule.scheduleJob("*/5 * * * * *", async () => {
  if (isHooterRunning) return;
  isHooterRunning = true;

  try {
    await updateHooterStatus();
  } catch (err) {
    console.error("updateHooterStatus error:", err);
  }

  isHooterRunning = false;
});


schedule.scheduleJob("*/10 * * * * *", async () => {
  if (isHumidityRunning) return;
  isHumidityRunning = true;

  try {
    await fetchAndReadHumiditySensors();
  } catch (err) {
    console.error("fetchAndReadHumiditySensors error:", err);
  }

  isHumidityRunning = false;
});


schedule.scheduleJob("*/10 * * * * *", async () => {
  if (isSmokeRunning) return;
  isSmokeRunning = true;

  try {
    await readFromAllSmokeSensors();
  } catch (err) {
    console.error("readFromAllSmokeSensors error:", err);
  }

  isSmokeRunning = false;
});


schedule.scheduleJob("0 * * * *", async () => {
  try {
    await syncpresets();
  } catch (err) {
    console.error("syncpresets error:", err);
  }
});