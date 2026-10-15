const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { fetchCameraStreamUrl } = require('./onvif');
const { WebSocketServer } = require('ws');

const GST_HELPER = path.join(__dirname, 'webrtc_gst_helper.js');
const STREAM_FPS = Number(process.env.WEBRTC_STREAM_FPS || 30);
const WEBRTC_BITRATE = Number(process.env.WEBRTC_BITRATE || 4000000);
const RTSP_LATENCY_MS = Number(process.env.WEBRTC_RTSP_LATENCY_MS || 80);

const activeStreams = new Map();
let signalingServer = null;

function splitRtspCredentials(rtspUrl) {
  const match = String(rtspUrl).match(/^(rtsps?:\/\/)(.+)@([^@/]+)(\/.*)?$/);
  if (!match) return { url: rtspUrl, username: null, password: null };
  const [, scheme, userinfo, hostPart, pathPart = ''] = match;
  const sep = userinfo.indexOf(':');
  if (sep < 0) {
    return { url: `${scheme}${hostPart}${pathPart}`, username: userinfo, password: null };
  }
  return {
    url: `${scheme}${hostPart}${pathPart}`,
    username: userinfo.slice(0, sep),
    password: userinfo.slice(sep + 1),
  };
}

function sendJson(entry, message) {
  if (!entry || !entry.process || !entry.process.stdin.writable) return;
  try {
    entry.process.stdin.write(`${JSON.stringify(message)}\n`);
  } catch (_) {}
}

function launch(cameraId, rtspUrl, viewer, onMessage) {
  const { url, username, password } = splitRtspCredentials(rtspUrl);
  const args = [GST_HELPER, url];
  if (username !== null) args.push(username);
  if (password !== null) args.push(password);

  const proc = spawn('gjs', args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...process.env },
  });

  const entry = { cameraId: String(cameraId), viewer, process: proc, stopping: false };
  let stdoutBuffer = '';

  proc.stdout.setEncoding('utf8');
  proc.stdout.on('data', (chunk) => {
    stdoutBuffer += chunk;
    let newline;
    while ((newline = stdoutBuffer.indexOf('\n')) >= 0) {
      const line = stdoutBuffer.slice(0, newline).trim();
      stdoutBuffer = stdoutBuffer.slice(newline + 1);
      if (!line) continue;
      try {
        onMessage(JSON.parse(line));
      } catch (error) {
        console.warn(`[camera ${cameraId}] invalid GJS message:`, line);
      }
    }
  });

  proc.stderr.setEncoding('utf8');
  proc.stderr.on('data', (chunk) => {
    console.error(`[camera ${cameraId}] GStreamer: ${chunk.trim()}`);
  });

  proc.on('exit', (code, signal) => {
    if (activeStreams.get(String(cameraId)) !== entry) return;
    activeStreams.delete(String(cameraId));
    if (!entry.stopping) {
      onMessage({ type: 'status', status: 'ERROR', message: `GStreamer worker exited (code=${code}, signal=${signal})` });
    }
  });

  proc.on('error', (error) => {
    onMessage({ type: 'status', status: 'ERROR', message: `Could not start GJS/GStreamer worker: ${error.message}` });
  });

  activeStreams.set(String(cameraId), entry);
  return entry;
}

async function startCameraStream(cameraId, viewer, onMessage) {
  const id = String(cameraId);
  const existing = activeStreams.get(id);
  if (existing) {
    // Current milestone: one active browser peer per camera. A later multi-viewer
    // optimization can share one decoded pipeline and add multiple webrtcbin branches.
    stopCameraStream(id);
  }

  const rtspUrl = await fetchCameraStreamUrl(cameraId);
  if (!rtspUrl) throw new Error(`No RTSP URL configured for camera ${cameraId}`);

  const entry = launch(id, rtspUrl, viewer, onMessage);
  entry.rtspUrl = rtspUrl;
  entry.startedAt = Date.now();

  return {
    cameraId: id,
    protocol: 'WebRTC',
    fps: STREAM_FPS,
    bitrate: WEBRTC_BITRATE,
    rtspLatencyMs: RTSP_LATENCY_MS,
  };
}

function handleMessage(cameraId, message) {
  sendJson(activeStreams.get(String(cameraId)), message);
}

function stopCameraStream(cameraId) {
  const id = String(cameraId);
  const entry = activeStreams.get(id);
  if (!entry) return;
  entry.stopping = true;
  sendJson(entry, { type: 'stop' });
  setTimeout(() => {
    try { entry.process.kill('SIGTERM'); } catch (_) {}
  }, 500);
  activeStreams.delete(id);
}

function getStreamStatus(cameraId) {
  const entry = activeStreams.get(String(cameraId));
  if (!entry) return { active: false };
  return { active: true, protocol: 'WebRTC', fps: STREAM_FPS, bitrate: WEBRTC_BITRATE };
}

function attachWebRTCSignaling(server, pathName = '/webrtc') {
  if (signalingServer) return signalingServer;

  signalingServer = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    let url;
    try { url = new URL(request.url, `http://${request.headers.host}`); } catch (_) {
      socket.destroy();
      return;
    }
    if (url.pathname !== pathName) return;

    signalingServer.handleUpgrade(request, socket, head, (ws) => {
      signalingServer.emit('connection', ws, request, url);
    });
  });

  signalingServer.on('connection', async (ws, request, url) => {
    const cameraId = url.searchParams.get('cameraId');
    if (!cameraId) {
      ws.send(JSON.stringify({ type: 'status', status: 'ERROR', message: 'cameraId is required' }));
      ws.close();
      return;
    }

    const sendToBrowser = (message) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(message));
    };

    try {
      await startCameraStream(cameraId, ws, sendToBrowser);
    } catch (error) {
      sendToBrowser({ type: 'status', status: 'ERROR', message: error.message });
      ws.close();
      return;
    }

    ws.on('message', (raw) => {
      try {
        const message = JSON.parse(raw.toString());
        handleMessage(cameraId, message);
      } catch (error) {
        sendToBrowser({ type: 'status', status: 'ERROR', message: `Invalid signaling message: ${error.message}` });
      }
    });

    ws.on('close', () => stopCameraStream(cameraId));
    ws.on('error', () => stopCameraStream(cameraId));
  });

  return signalingServer;
}

function stopAll() {
  for (const id of Array.from(activeStreams.keys())) stopCameraStream(id);
}

module.exports = {
  startCameraStream,
  handleMessage,
  stopCameraStream,
  getStreamStatus,
  stopAll,
  attachWebRTCSignaling,
};
