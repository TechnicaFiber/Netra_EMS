let io;

function initSocket(server) {
  io = require("./socket")(server);
}

function TriggerSystemState() {
  if (io) {
    const data = "New status Updated";
    io.emit("systemstate", data);
  } else {
    console.error("Socket.io instance not initialized");
  }
}

function emitAlarmTriggered() {
  if (io) {
    io.emit("alarmTriggered", "Alarm Triggered");
  } else {
    console.error("Socket.io instance not initialized");
  }
}

function emitNotification(data) {
  if (io) {
    io.emit("notification", data);
  } else {
    console.error("Socket.io instance not initialized");
  }
}

function emitLiveRoomData(data) {
  if (io) {
    io.emit("liveRoomData", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitLiveRoomInfoData(data) {
  if (io) {
    io.emit("liveRoomInfoData", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitLiveRoomDtsData(data) {
  if (io) {
    io.emit("liveRoomDtsData", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitLivePageDashboardData(data) {
  if (io) {
    io.emit("livePageDashboard", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitActiveAlarmData(data) {
  if (io) {
    io.emit("liveActiveAalrm", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitAlarmCameraPopup(data) {
  if (io) {
    io.emit("alarmCameraPopup", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

function emitLatestAlarmCameraPopup(data) {
  if (io) {
    io.emit("latestalarmCameraPopup", data);
  } else {
    console.error("Socket.io instance not intialized");
  }
}

// live crowd counting numbers (see src/crowdCounting/crowdState.js)
function emitCrowdState(data) {
  if (io) {
    io.emit("crowdState", data);
  }
}

module.exports = {
  initSocket,
  emitCrowdState,
  TriggerSystemState,
  emitAlarmTriggered,
  emitLiveRoomData,
  emitLiveRoomInfoData,
  emitLiveRoomDtsData,
  emitNotification,
  emitLivePageDashboardData,
  emitActiveAlarmData,
  emitAlarmCameraPopup,
  emitLatestAlarmCameraPopup
};
