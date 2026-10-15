/*
LEGACY FFmpeg/MPEG-TS STREAM IMPLEMENTATION
-------------------------------------------
Kept only for historical reference. This code is intentionally disabled.
Live browser video is now provided by webrtcStream.js.

const WebSocket = require('ws');
const wsServer = new WebSocket.Server({ port: 5000 });
const { fetchCameraStreamUrl,getCameraById } = require("../camera/onvif");
const path = require("path");

let cameraStreams = {};
const ffmpeg = require('fluent-ffmpeg');
// Uses the system ffmpeg (installed via apt) instead of the bundled Windows ffmpeg.exe.
if (process.env.FFMPEG_PATH) {
  ffmpeg.setFfmpegPath(process.env.FFMPEG_PATH);
}

let streams = {};
async function startStream(data) {
  try {
    const { cameraId } = data;
    const camera = await getCameraById(cameraId);
    return camera;
  } catch (error) {
    console.error("Error starting stream:", error);
    throw error;
  }
}

wsServer.on('connection', async function connection(ws, req) {
  const url = require('url');
  const { cameraId } = url.parse(req.url, true).query;
  if (!cameraId) {
    ws.close();
    return;
  }

  // Start ffmpeg for this camera if not already running
  if (!cameraStreams[cameraId]) {
    const rtspUrl = await fetchCameraStreamUrl(cameraId);
    console.log(rtspUrl, '----');
    if (!rtspUrl) {
      console.warn(`No stream URL for camera ${cameraId}. Skipping FFmpeg.`);
      ws.close();
      return;
    }

    // const command = ffmpeg(rtspUrl)
    //   .outputOptions('-f', 'mpegts', '-codec:v', 'mpeg1video', '-r', '30')
    const command = ffmpeg(rtspUrl)
    .noAudio() // Stripping audio saves significant CPU
    .size('640x?') // Downscale resolution if you don't need 4K/1080p in the browser
    .videoCodec('mpeg1video')
    .outputOptions([
        '-f mpegts',
        '-b:v 800k',    // Limit bitrate (crucial for memory/bandwidth)
        '-r 20',        // Lower frame rate to 20 or 15
        '-preset ultrafast', // Tells the encoder to prioritize speed over compression
        '-tune zerolatency'
    ])
      .on('error', (err) => console.error(`FFmpeg error for camera ${cameraId}:`, err))
      .on('end', () => console.log(`FFmpeg ended for camera ${cameraId}`));

    const ffmpegStream = command.pipe();

    cameraStreams[cameraId] = { command, ffmpegStream, clients: [] };

    ffmpegStream.on('data', (chunk) => {
      const streamObj = cameraStreams[cameraId];
      if (!streamObj || !streamObj.clients) return;

      streamObj.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          try {
            client.send(chunk);
          } catch (e) {
            console.warn(`Send failed for camera ${cameraId}:`, e.message);
          }
        }
      });
    });
  }

  // Add this websocket client
  cameraStreams[cameraId].clients.push(ws);

  ws.on('close', () => {
    const streamObj = cameraStreams[cameraId];
    if (!streamObj) return;

    const index = streamObj.clients.indexOf(ws);
    if (index > -1) streamObj.clients.splice(index, 1);

    // Clean up when no clients left
    if (streamObj.clients.length === 0) {
      console.log(`Stopping FFmpeg for camera ${cameraId}`);
      streamObj.ffmpegStream.removeAllListeners('data');
      streamObj.command.kill('SIGKILL');  // Now works, as it's a real ffmpeg process
      delete cameraStreams[cameraId];
    }
  });
});

module.exports = {
  startStream,
};

*/
