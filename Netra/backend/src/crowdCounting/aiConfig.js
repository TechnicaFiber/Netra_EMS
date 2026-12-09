// aiConfig.js -- what the AI program counts, built from NETRA's own data:
//   Crowd Counting rooms -> the cameras added to them -> each camera's RTSP address, IP and counting line.
// Only cameras added to a room are sent (not every camera of Camera Management), and only those that
// have a counting line (a camera without a line cannot be counted; the page shows "Line not set").
// The AI program reads this at its start from GET /internal/crowd/ai-config (internalRoute.js) and starts
// again when NETRA sends "reload_config" (aiLink.js) after a room, camera or line changed.
const crypto = require("crypto");
const CrowdRoom = require("../models/crowdRoom");
const CrowdRoomCamera = require("../models/crowdRoomCamera");
const CrowdCameraLine = require("../models/crowdCameraLine");
const Camera = require("../models/camera");
const CameraDetails = require("../models/cameraDetail");
const { fetchCameraStreamUrl } = require("../camera/onvif");

// The AI detector is built for a batch of 6 pictures: it can count at most 6 cameras in total.
const MAX_AI_CAMERAS = 6;
const MAX_ROOM_CAMERAS = 6;
const RTSP_TIMEOUT_MS = 8000;

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);
}

// The camera's RTSP address with its login, main stream (the counting uses the full picture).
async function rtspUrlFor(camera) {
  if (camera.connectionType && camera.connectionType !== "Onvif") return null;   // API cameras have no RTSP
  let url = null;
  try {
    url = await withTimeout(fetchCameraStreamUrl(camera.id), RTSP_TIMEOUT_MS);
  } catch (error) {
    url = null;
  }
  if (!url || typeof url !== "string" || !url.startsWith("rtsp")) return null;
  return encodeLogin(url.replace(/subtype=1/, "subtype=0"));
}

// NETRA puts the login into the address as typed: "rtsp://admin:pass@123@192.168.1.58:554/...".
// A password with "@", ":", "/" ... makes that address ambiguous for the video reader, so the login is
// URL-encoded ("pass%40123"), like the AI program's own config did. The host is after the LAST "@"
// before the path.
function encodeLogin(url) {
  const m = /^(rtsps?:\/\/)(.*)@([^@/]+)(\/.*)?$/.exec(url);
  if (!m) return url;
  const [, scheme, login, host, rest = ""] = m;
  const i = login.indexOf(":");
  const enc = (s) => {
    let plain = s;
    try { plain = decodeURIComponent(s); } catch { /* not encoded */ }
    return encodeURIComponent(plain);
  };
  const user = i < 0 ? login : login.slice(0, i);
  const userinfo = i < 0 ? enc(user) : `${enc(user)}:${enc(login.slice(i + 1))}`;
  return `${scheme}${userinfo}@${host}${rest}`;
}

async function loadRooms() {
  return CrowdRoom.findAll({
    where: { isDeleted: false },
    include: [{
      model: CrowdRoomCamera,
      as: "roomCameras",
      include: [{ model: Camera, include: [CameraDetails] }],
    }],
    order: [["id", "ASC"]],
  });
}

// { rooms: [{room_id, name, cameras: [{camera_id, name, ip, rtsp_url, line{x1,y1,x2,y2}, invert}]}],
//   skipped: [{camera_id, name, room_id, reason}], fingerprint }
// The RTSP address holds the camera password: this goes ONLY to the AI program on this machine.
// summary = true: only the fingerprint, without asking the cameras for their RTSP address (fast; the AI
// program asks for it every 30 s to notice a change it was not told about).
// The fingerprint covers rooms, cameras, IPs and lines -- what NETRA wants counted -- not the RTSP lookups.
async function build({ summary = false } = {}) {
  const roomRows = await loadRooms();
  const lines = {};
  for (const l of await CrowdCameraLine.findAll()) lines[l.cameraId] = l;

  const out = [];
  const skipped = [];
  let total = 0;
  for (const room of roomRows) {
    const cams = [];
    const links = room.roomCameras.slice().sort((a, b) => a.displayIndex - b.displayIndex);
    for (const rc of links) {
      const cam = rc.Camera;
      const name = cam ? cam.name : `Camera ${rc.cameraId}`;
      const skip = (reason) => skipped.push({ camera_id: String(rc.cameraId), name, room_id: room.roomId, reason });
      if (!cam || cam.isDeleted || !cam.CameraDetail || cam.CameraDetail.isDeleted) { skip("camera deleted"); continue; }
      const line = lines[rc.cameraId];
      if (!line) { skip("no counting line set"); continue; }
      if (total >= MAX_AI_CAMERAS) { skip(`the AI program counts at most ${MAX_AI_CAMERAS} cameras`); continue; }
      cams.push({
        cam,
        entry: {
          camera_id: String(cam.id),
          name: cam.name || `Camera ${cam.id}`,
          ip: cam.CameraDetail.ip,
          line: { x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2 },
          invert: !!line.invert,
        },
      });
      total += 1;
    }
    if (cams.length > 0) out.push({ room_id: room.roomId, name: room.name, cams });
  }
  // changes whenever what NETRA wants counted changes (the AI program compares it to know when to start again)
  const wanted = out.map((r) => ({ room_id: r.room_id, name: r.name, cameras: r.cams.map((c) => c.entry) }));
  const fingerprint = crypto.createHash("sha256").update(JSON.stringify(wanted)).digest("hex").slice(0, 16);
  if (summary) {
    return { fingerprint, cameras: total, skipped };
  }

  const rooms = [];
  for (const r of out) {
    const cameras = [];
    for (const { cam, entry } of r.cams) {
      const url = await rtspUrlFor(cam);
      if (!url) {
        skipped.push({ camera_id: entry.camera_id, name: entry.name, room_id: r.room_id,
          reason: "no RTSP address (camera not reachable over ONVIF)" });
        continue;
      }
      cameras.push({ ...entry, rtsp_url: url });
    }
    if (cameras.length > 0) rooms.push({ room_id: r.room_id, name: r.name, cameras });
  }
  return { rooms, skipped, fingerprint };
}

// How many cameras are in crowd-counting rooms now (for the 6-camera limit when adding one).
async function assignedCameraCount() {
  return CrowdRoomCamera.count({
    include: [{ model: CrowdRoom, where: { isDeleted: false }, required: true }],
  });
}

module.exports = { build, assignedCameraCount, rtspUrlFor, MAX_AI_CAMERAS, MAX_ROOM_CAMERAS };
