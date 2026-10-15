const {
  listAlarms,
  createAlarm,
  createAlarmTimeline,
  listAlarmHistory,
  systemstate,
  userlist,
  listAlarmDetails,
  listAlarmChart,
  listsensorAlarm,
} = require("../controllers/alarmController");
const { emitActiveAlarmData, emitNotification } = require("../socket/socketManager");
let pageActiveAlarmInterval = null;
let notificationAlarmInterval = null;
const addAlarm = async (req, res) => {
  try {
     await createAlarm(req.body);
    res
      .status(200)
      .json({ success: true, message: "Alarm added successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAlarm = async (req, res) => {
  try {
    const alarmList = await listAlarms(req.body);
    res.status(200).json({ success: true, data: alarmList });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAlarmHistory = async (req, res) => {
  try {
    const alarmListHistory = await listAlarmHistory(req.body);
    res.status(200).json({ success: true, data: alarmListHistory });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const addAlarmTimeline = async (req, res) => {
  try {
    const alarmTimeline = await createAlarmTimeline(req.body, req.userId);
    res.status(200).json({ success: true, message: alarmTimeline });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getsystemstatus = async (req, res) => {
  try {
    const getsystemstatus = await systemstate(req.body);
    res.status(200).json({ success: true, data: getsystemstatus });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getuserlist = async (req, res) => {
  try {
    const getuserlist = await userlist(req.body);
    res.status(200).json({ success: true, data: getuserlist });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAlarmDetails = async (req, res) => {
  try {
    const alarmDetails = await listAlarmDetails();
    // emitNotification(alarmDetails)
    clearAlarmNotificationIntervalId();
        if (!notificationAlarmInterval) {
          notificationAlarmInterval = setInterval(async () => {
            emitNotification(await listAlarmDetails());
          }, 5000);
        }
    res.status(200).json({ success: true, data: alarmDetails });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAlarmChart = async (req, res) => {
  try {
    const alarmDetails = await listAlarmChart(req.body);
    res.status(200).json({ success: true, data: alarmDetails });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const getAllSensorAlarm = async (req, res) => {
  try {
    const data = req.body;
    const AllalarmDetails = await listsensorAlarm(data);
    clearActiveAlarmIntervalId();
    if (!pageActiveAlarmInterval) {
      pageActiveAlarmInterval = setInterval(async () => {
        emitActiveAlarmData(await listsensorAlarm(data));
      }, 10000);
    }
    res.status(200).json({ success: true, data: AllalarmDetails });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
const clearActiveAlarmIntervalId = () => {
  if (pageActiveAlarmInterval) {
    clearInterval(pageActiveAlarmInterval);
    pageActiveAlarmInterval = null;
  }
};

const clearAlarmNotificationIntervalId = () => {
  if (notificationAlarmInterval) {
    clearInterval(notificationAlarmInterval);
    notificationAlarmInterval = null;
  }
};
module.exports = {
  addAlarm,
  getAlarm,
  addAlarmTimeline,
  getAlarmHistory,
  getsystemstatus,
  getuserlist,
  getAlarmDetails,
  getAlarmChart,
  getAllSensorAlarm,
  clearActiveAlarmIntervalId,
  clearAlarmNotificationIntervalId
};
