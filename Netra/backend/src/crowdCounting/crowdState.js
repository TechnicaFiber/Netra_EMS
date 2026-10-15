// crowdState.js -- the live crowd counting numbers shown in NETRA.
//
// The AI program (Siddhika's counting app) owns the cameras, the counting lines and the counting.
// About once a second it sends, for every camera it watches: the camera's IP, whether frames arrive,
// and the camera's running IN and OUT numbers (type "counts"). This module turns that into what the
// pages show, per camera IP; the Live page maps a camera to its room (rooms are NETRA's) and sums:
//
//   camera IN / OUT      what the AI program counted, since the last Reset Count / Set Occupancy
//   camera occupancy     max(0, IN - OUT)
//   room total           set occupancy + all IN - all OUT of the room's cameras, never below 0 (the page sums it)
//   Set Occupancy        the room's cameras go back to 0 IN / OUT (also IN THE AI PROGRAM) and the room starts at that number
//   Reset Count          every camera back to 0 (also in the AI program), every set occupancy forgotten
//
// The numbers of the AI program are running totals, and they restart from 0 when that program
// restarts or is told to reset. So each camera's numbers are followed as (session, epoch, in, out):
//   same session and epoch  ->  the increase since the last message is added
//   anything else           ->  a new run: all of the numbers of that message are added
// session = new every time the AI program starts, epoch = +1 at every reset of that camera.
// Everything is saved every few seconds and restored at start, so a backend restart loses nothing.
const socketManager = require("../socket/socketManager");

const STALE_AFTER_MS = 6000;   // no message for this long -> cameras shown as inactive
const SAVE_DELAY_MS = 2000;    // the numbers are written to the database at most this often
const PUSH_EVERY_MS = 150;     // live page updates: at most ~6 per second, only when something changed
const RESEND_RESET_MS = 2000;  // a reset the AI program has not applied yet is sent again after this

const state = {
  shown: {},       // ip -> { in, out }                    what the pages show
  last: {},        // ip -> { session, epoch, in, out }    the AI program's last numbers
  roomBase: {},    // roomId -> people inside when the occupancy was set
  pending: {},     // ip -> { session, epoch } | null      reset sent, the AI program has not applied it yet
};
const live = {
  meta: {},        // ip -> { name, active, fps }
  linkUp: false,
  lastMessageAt: 0,
};

let store = null;        // { load(): Promise<object|null>, save(object): Promise }
let sendReset = () => false;     // (ips|null) => sent?   set by aiLink
let saveTimer = null;
let pushDirty = false;
let lastFresh = false;
let pushTimer = null;
const resentAt = {};

function touch() {
  pushDirty = true;
}

function markDirty() {
  touch();
  if (!store || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flush();
  }, SAVE_DELAY_MS);
}

async function flush() {
  if (!store) return;
  try {
    await store.save(JSON.parse(JSON.stringify(state)));
  } catch (error) {
    console.error("[crowd-state] could not save the counts:", error.message);
  }
}

async function load(newStore) {
  store = newStore;
  try {
    const saved = await store.load();
    if (saved && typeof saved === "object") {
      state.shown = saved.shown || {};
      state.last = saved.last || {};
      state.roomBase = saved.roomBase || {};
      state.pending = saved.pending || {};
      console.log(`[crowd-state] counts restored (${Object.keys(state.shown).length} camera(s))`);
    }
  } catch (error) {
    console.error("[crowd-state] could not read the saved counts:", error.message);
  }
}

function setResetSender(fn) {
  sendReset = fn;
}

function row(ip) {
  if (!state.shown[ip]) state.shown[ip] = { in: 0, out: 0 };
  return state.shown[ip];
}

// ----------------------------------------------------------- from the AI program

function setLink(up) {
  live.linkUp = up;
  if (up) live.lastMessageAt = Date.now();
  touch();
}

function applyHello(msg) {
  for (const c of msg.cameras || []) {
    const ip = String(c.camera_ip);
    live.meta[ip] = Object.assign(live.meta[ip] || {}, { name: c.name || "" });
    row(ip);
  }
  touch();
}

// the AI program's per-camera numbers: { type:"counts", session_id, cameras:[{camera_ip,name,active,fps,in,out,epoch}] }
function applyCounts(msg) {
  const session = String(msg.session_id || "");
  let changed = false;
  const resend = [];
  for (const c of msg.cameras || []) {
    const ip = String(c.camera_ip);
    const epoch = Number.isInteger(c.epoch) ? c.epoch : 0;
    const her = { in: Math.max(0, Number(c.in) || 0), out: Math.max(0, Number(c.out) || 0) };
    live.meta[ip] = { name: c.name || (live.meta[ip] && live.meta[ip].name) || "", active: !!c.active, fps: c.fps };
    const shown = row(ip);

    if (Object.prototype.hasOwnProperty.call(state.pending, ip)) {
      const base = state.pending[ip];
      if (base === null) {
        state.pending[ip] = { session, epoch };         // the epoch before the reset is applied
        resend.push(ip);
        continue;
      }
      if (base.session === session && base.epoch === epoch) {
        resend.push(ip);                                 // still the old numbers: the reset has not arrived yet
        continue;
      }
      delete state.pending[ip];                          // the AI program applied it: its numbers start again from 0
      delete state.last[ip];
      changed = true;
    }

    const last = state.last[ip];
    let dIn;
    let dOut;
    if (last && last.session === session && last.epoch === epoch && her.in >= last.in && her.out >= last.out) {
      dIn = her.in - last.in;
      dOut = her.out - last.out;
    } else {
      dIn = her.in;
      dOut = her.out;
    }
    if (dIn || dOut) {
      shown.in += dIn;
      shown.out += dOut;
      changed = true;
    }
    state.last[ip] = { session, epoch, in: her.in, out: her.out };
  }
  live.lastMessageAt = Date.now();
  if (resend.length) resendResets(resend);
  if (changed) markDirty();
  else touch();
}

function resendResets(ips) {
  const now = Date.now();
  const due = ips.filter((ip) => !resentAt[ip] || now - resentAt[ip] >= RESEND_RESET_MS);
  if (!due.length) return;
  if (sendReset(due)) for (const ip of due) resentAt[ip] = now;
}

// called when the connection to the AI program opens: resets that were asked while it was away
function onLinkUp() {
  const ips = Object.keys(state.pending);
  if (ips.length && sendReset(ips)) for (const ip of ips) resentAt[ip] = Date.now();
}

// ------------------------------------------------------------ from the NETRA pages

function allIps() {
  return Array.from(new Set([...Object.keys(state.shown), ...Object.keys(live.meta)]));
}

function zero(ips) {
  for (const ip of ips) {
    const r = row(ip);
    r.in = 0;
    r.out = 0;
    const last = state.last[ip];
    state.pending[ip] = last ? { session: last.session, epoch: last.epoch } : null;
  }
  if (ips.length && sendReset(ips)) for (const ip of ips) resentAt[ip] = Date.now();
}

function resetAll() {
  const ips = allIps();
  zero(ips);
  state.roomBase = {};
  markDirty();
  console.log(`[crowd-state] counts reset for ${ips.length} camera(s)`);
  return ips.length;
}

// ips: the IPs of the cameras in that room (NETRA's room, from the database)
function setOccupancy(room, occupancy, ips) {
  zero(ips);
  state.roomBase[room] = occupancy;
  markDirty();
  console.log(`[crowd-state] occupancy of ${room} set to ${occupancy} (${ips.length} camera(s) reset)`);
  return ips.length;
}

// -------------------------------------------------------------------- to the pages

function isFresh() {
  return live.linkUp && Date.now() - live.lastMessageAt <= STALE_AFTER_MS;
}

function payload() {
  const fresh = isFresh();
  const cameras = {};
  for (const ip of allIps()) {
    const r = state.shown[ip] || { in: 0, out: 0 };
    const m = live.meta[ip] || {};
    cameras[ip] = {
      camera_ip: ip,
      name: m.name || "",
      active: !!(fresh && m.active),
      in: r.in,
      out: r.out,
      occupancy: Math.max(0, r.in - r.out),
    };
  }
  return { type: "state", ai_connected: fresh, cameras, room_base: { ...state.roomBase } };
}

function start() {
  if (pushTimer) return;
  pushTimer = setInterval(() => {
    const fresh = isFresh();
    if (fresh !== lastFresh) {          // the AI program went quiet / came back
      lastFresh = fresh;
      pushDirty = true;
    }
    if (pushDirty) {
      pushDirty = false;
      socketManager.emitCrowdState(payload());
    }
  }, PUSH_EVERY_MS);
}

function stop() {
  if (pushTimer) clearInterval(pushTimer);
  pushTimer = null;
}

module.exports = {
  load, start, stop, flush, setLink, setResetSender, onLinkUp, applyHello, applyCounts,
  resetAll, setOccupancy, payload, STALE_AFTER_MS,
};
