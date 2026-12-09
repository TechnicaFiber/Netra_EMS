// aiLink.js -- WebSocket CLIENT to the AI program (Siddhika's counting app, the WebSocket server).
//
// Messages are JSON text, one object per message, with a "type". Full description:
// backend/docs/CROWD_COUNTING_WS_PROTOCOL.md
//
//   AI program -> backend   hello    session id + the cameras it watches (IP and name), sent first
//                           counts   about once a second, per camera: IP, active, fps, running IN / OUT, epoch
//   backend -> AI program   reset_counts   zero the counters of these cameras (camera_ips) or of all (null)
//                           reload_config  rooms / cameras / lines changed: read GET /internal/crowd/ai-config again
//
// The connection is opened by this side and re-opened by itself, with a growing pause, whenever it drops.
const WebSocket = require("ws");
const crowdState = require("./crowdState");

const URL = process.env.AI_WS_URL || "ws://127.0.0.1:8600/ws";
const TOKEN = process.env.AI_VIDEO_INTERNAL_TOKEN || "";
const PING_EVERY_MS = 15000;

let ws = null;
let retryMs = 2000;
let retryTimer = null;
let pingTimer = null;
let alive = false;
let stopped = false;
let lastProblem = "";
let lastProblemAt = 0;

function problem(text) {        // log a repeating connection problem once a minute, not every retry
  const now = Date.now();
  if (text === lastProblem && now - lastProblemAt < 60000) return;
  lastProblem = text;
  lastProblemAt = now;
  console.warn(`[crowd-ai] ${text}`);
}

function isConnected() {
  return !!ws && ws.readyState === WebSocket.OPEN;
}

function send(obj) {
  if (!isConnected()) return false;
  ws.send(JSON.stringify(obj));
  return true;
}

// Reset Count / Set Occupancy: the AI program zeroes the counters too, so its numbers and NETRA's stay the same
function sendReset(ips) {
  return send({ type: "reset_counts", camera_ips: ips });
}

// Rooms, cameras or counting lines changed in NETRA: the AI program reads GET /internal/crowd/ai-config
// again (it restarts its video pipeline). If it is not connected now it reads the new config when it starts,
// and it also checks the config's fingerprint every 30 s, so a missed message is caught up.
// Several changes in a row (e.g. Edit camera = remove + add) are sent as ONE message 3 s after the last one,
// so the AI program restarts once.
let reloadTimer = null;
function reloadConfig() {
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    reloadTimer = null;
    const sent = send({ type: "reload_config" });
    console.log(`[crowd-ai] config changed${sent ? " -- told the AI program to reload it" : " (AI program not connected; it reads it at its start)"}`);
  }, 3000);
}

function onMessage(raw) {
  alive = true;
  let msg;
  try {
    msg = JSON.parse(raw.toString());
  } catch {
    console.warn("[crowd-ai] ignoring a message that is not JSON");
    return;
  }
  switch (msg.type) {
    case "hello":
      console.log(`[crowd-ai] AI program says hello: session ${msg.session_id}, ${(msg.cameras || []).length} camera(s)`);
      crowdState.applyHello(msg);
      break;
    case "counts":
      crowdState.applyCounts(msg);
      break;
    case "error":
      console.warn(`[crowd-ai] the AI program reports an error: ${msg.message || JSON.stringify(msg)}`);
      break;
    default:
      break;     // a message type this version does not know: ignore it
  }
}

function scheduleReconnect() {
  if (stopped || retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connect();
  }, retryMs);
  retryMs = Math.min(retryMs * 2, 10000);
}

function connect() {
  if (stopped) return;
  const headers = TOKEN ? { "x-ai-video-token": TOKEN } : {};
  const socket = new WebSocket(URL, { headers, handshakeTimeout: 5000 });
  ws = socket;

  socket.on("open", () => {
    retryMs = 2000;
    alive = true;
    lastProblem = "";
    console.log(`[crowd-ai] connected to the AI program at ${URL}`);
    crowdState.setLink(true);
    crowdState.onLinkUp();
  });
  socket.on("message", onMessage);
  socket.on("pong", () => { alive = true; });
  socket.on("error", (error) => problem(`AI program not reachable (${error.message}) -- will keep trying`));
  socket.on("close", () => {
    if (ws === socket) ws = null;
    crowdState.setLink(false);
    scheduleReconnect();
  });
}

function start() {
  stopped = false;
  crowdState.setResetSender(sendReset);
  connect();
  if (!pingTimer) {
    pingTimer = setInterval(() => {      // a silent half-dead connection is closed after one missed ping
      if (!isConnected()) return;
      if (!alive) {
        console.warn("[crowd-ai] the AI program does not answer -- closing the connection");
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, PING_EVERY_MS);
  }
}

function stop() {
  stopped = true;
  if (retryTimer) clearTimeout(retryTimer);
  if (pingTimer) clearInterval(pingTimer);
  retryTimer = pingTimer = null;
  if (ws) ws.close();
}

module.exports = { start, stop, isConnected, sendReset, reloadConfig };
