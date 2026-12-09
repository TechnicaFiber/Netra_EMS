require("./src/utils/consoleOverride");
const express = require("express");
const cors = require("cors");
const http = require("http");
const socketManager = require("./src/socket/socketManager");
const initializeDatabase = require("./src/config/databaseInit");
const userRoutes = require("./src/routes/userRoute");
const dtsRoutes = require("./src/routes/dtsRoute");
const channelRoutes = require("./src/routes/channelRoute");
const zoneRoutes = require("./src/routes/zoneRoute");
const subzoneRoutes = require("./src/routes/subzoneRoute");
const alarmRoutes = require("./src/routes/alarmRoute");
const reportRoutes = require("./src/routes/reportRoute");
const pageRoutes = require("./src/routes/pageRoute");
const humiditySensorRoutes = require("./src/routes/humiditySensorRoute");
const smokeSensorRoutes = require("./src/routes/smokeSensorRoute");
const cameraRoutes = require("./src/routes/cameraRoute");
const roomRoutes = require("./src/routes/roomRoute");
const stream = require("./src/routes/streamRoute");
const modbus = require("./src/routes/modbusRoute");
const publicRoutes = require("./src/routes/publicRoutes");
const deviceCameraMapping = require("./src/routes/deviceCameraMappingRoute");
const healthCheck = require("./src/routes/healthCheck")
const hooter = require("./src/routes/hooterRoute")
const internalRoutes = require("./src/routes/internalRoute");
const crowdCountingRoutes = require("./src/routes/crowdCountingRoute");
const crowdCountingLiveRoutes = require("./src/routes/crowdCountingLiveRoute");
const crowdCounting = require("./src/crowdCounting");
const configImportRoutes = require("./src/routes/configImportRoute");
require("dotenv").config();
const serveIndex = require('serve-index');
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
// Larger limit so "Load Configuration" can post many zones in one request
app.use(express.json({ limit: "10mb" }));

// initializeDatabase();

// Start the server
// const server = http.createServer(app);

// socketManager.initSocket(server);

// server.listen(PORT, () => {
//   console.log(`Server is running on port ${PORT}`);
// });
initializeDatabase()
  .then(() => {
    const server = http.createServer(app);
    socketManager.initSocket(server);
    crowdCounting.start().catch((err) => console.error("Crowd counting could not start:", err));
    const webrtcStream = require("./src/camera/webrtcStream");
    webrtcStream.attachWebRTCSignaling(server, "/webrtc");

    server.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });

    // Require and start scheduler only after DB is ready
    const scheduler = require("./src/utils/scheduler");
    scheduler.start && scheduler.start(); // if you export start() function
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
app.use(userRoutes);
app.use(dtsRoutes);
app.use(channelRoutes);
app.use(zoneRoutes);
app.use(subzoneRoutes);
app.use(alarmRoutes);
app.use(reportRoutes);
app.use(modbus);
app.use(pageRoutes);
app.use(humiditySensorRoutes);
app.use(smokeSensorRoutes);
app.use(cameraRoutes);
app.use(roomRoutes);
app.use(publicRoutes);
app.use(stream);
app.use(deviceCameraMapping)
app.use(healthCheck)
app.use(hooter)
app.use("/internal", internalRoutes);
app.use(crowdCountingRoutes);
app.use(crowdCountingLiveRoutes);
app.use(configImportRoutes);
// app.use("/uploads", express.static("uploads"));
// const scheduler = require("./src/utils/scheduler");
app.use('/uploads',
  express.static('uploads'),
  serveIndex('uploads', { icons: true })
);