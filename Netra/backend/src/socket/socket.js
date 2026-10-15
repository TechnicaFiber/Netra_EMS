const socketIO = require("socket.io");
const {
  clearIntervalId,
  clearRoomInfoIntervalId,
  clearRoomDtsIntervalId,
} = require("../manager/roomManager");
const { clearDashboardPageIntervalId } = require("../manager/pageManager");
const { listlatestAlarmPopup } = require("../controllers/deviceCamereMappingController");
const { clearAlarmNotificationIntervalId } = require("../manager/alarmManager");

module.exports = function (server) {
  const io = socketIO(server, {
    // Specify allowed origins
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      allowedHeaders: ["Authorization", "Content-Type"],
      credentials: false,
    },
  });

  io.on("connection", (socket) => {
    console.log("A client connected");

    socket.on("disconnect", () => {
      console.log("A client disconnected");
    });

    socket.on("systemstate", (message) => {
      console.log("Received message:", message);
    });

    socket.on("notification", (message) => {
      console.log("Received message:", message);
    });

    socket.on("clear", () => {
      clearIntervalId();
      console.log("Interval cleared");
    });

    socket.on("clearRoomInfo", () => {
      clearRoomInfoIntervalId();
      console.log("Interval cleared");
    });

    socket.on("clearRoomDts", () => {
      clearRoomDtsIntervalId();
      console.log("Interval cleared");
    });

    socket.on("clearDashboardPage", () => {
      clearDashboardPageIntervalId();
      console.log("Dashboard Page Interval cleared");
    });

    socket.on("alarmCameraPopup",  async () => {
         await listlatestAlarmPopup ()    
    });

    socket.on("clearAlarmNotification", () => {
      clearAlarmNotificationIntervalId();
      console.log("Dashboard Page Interval cleared");
    });
  });

  return io;
};
