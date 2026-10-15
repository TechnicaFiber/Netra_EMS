#!/usr/bin/env node
// A stand-in for the real AI program (Siddhika's counting app), speaking the same WebSocket protocol
// (backend/docs/CROWD_COUNTING_WS_PROTOCOL.md). For testing the NETRA side without any camera:
//
//   node tools/fake_ai_server.js [--port 8600] [--cameras 192.168.1.22,192.168.1.51,...] [--auto]
//
//   --auto               count a random crossing every ~1.5 s
//   type  in <ip>        a person walks IN at that camera        out <ip>   OUT        quit   stop
//
// The real program must behave the same way: send "hello" first, then a "counts" message every second
// with each camera's running IN / OUT, and zero the counters (epoch + 1) when told "reset_counts".
const { WebSocketServer } = require("ws");
const readline = require("readline");

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const PORT = Number(arg("--port", 8600));
const CAMERAS = arg("--cameras", "192.168.1.22,192.168.1.51,192.168.1.53,192.168.1.56").split(",").map((ip) => ({
  camera_ip: ip,
  name: `CAM-${ip.split(".").pop()}`,
  in: 0,
  out: 0,
  epoch: 0,
}));
const SESSION = new Date().toISOString().replace(/\.\d+Z$/, "");
const clients = new Set();

function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function counts() {
  return {
    type: "counts", session_id: SESSION, ts: Date.now(),
    cameras: CAMERAS.map((c) => ({ camera_ip: c.camera_ip, name: c.name, active: true, fps: 8.0, in: c.in, out: c.out, epoch: c.epoch })),
  };
}

function crossing(ip, direction) {
  const cam = CAMERAS.find((c) => c.camera_ip === ip);
  if (!cam) return console.log(`unknown camera ${ip}`);
  if (direction === "IN") cam.in += 1;
  else cam.out += 1;
  console.log(`crossing: ${ip} ${direction}  (IN ${cam.in}, OUT ${cam.out})`);
}

const wss = new WebSocketServer({ port: PORT, path: "/ws" });
wss.on("listening", () => console.log(`fake AI server on ws://127.0.0.1:${PORT}/ws  session ${SESSION}  cameras ${CAMERAS.map((c) => c.camera_ip).join(",")}`));

wss.on("connection", (ws) => {
  send(ws, { type: "hello", version: 1, session_id: SESSION, cameras: CAMERAS.map((c) => ({ camera_ip: c.camera_ip, name: c.name })) });
  send(ws, counts());
  clients.add(ws);
  ws.on("message", (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "reset_counts") {
      const ips = Array.isArray(msg.camera_ips) ? msg.camera_ips : null;
      let n = 0;
      for (const c of CAMERAS) {
        if (ips === null || ips.includes(c.camera_ip)) { c.in = 0; c.out = 0; c.epoch += 1; n += 1; }
      }
      console.log(`reset_counts: ${n} camera(s) zeroed`);
      for (const w of clients) send(w, counts());
    }
  });
  ws.on("close", () => clients.delete(ws));
});

setInterval(() => { for (const ws of clients) send(ws, counts()); }, 1000);

if (process.argv.includes("--auto")) {
  setInterval(() => {
    const cam = CAMERAS[Math.floor(Math.random() * CAMERAS.length)];
    crossing(cam.camera_ip, Math.random() < 0.5 ? "IN" : "OUT");
  }, 1500);
}

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const [cmd, ip] = line.trim().split(/\s+/);
  if (cmd === "in") crossing(ip, "IN");
  else if (cmd === "out") crossing(ip, "OUT");
  else if (cmd === "quit") process.exit(0);
});
