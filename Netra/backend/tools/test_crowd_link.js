#!/usr/bin/env node
// Automatic test of the NETRA side of the crowd counting WebSocket (no database, no cameras):
//   node tools/test_crowd_link.js
// Starts tools/fake_ai_server.js on a spare port, connects the real aiLink + crowdState to it and checks:
// per-camera IN / OUT, Set Occupancy and Reset Count (also in the AI program), a backend restart, an AI
// program restart, a reset while the AI program is away, and the "AI program gone" state.
// AI_SERVER_CMD (a JSON array, e.g. ["python3","/path/netra_demo_server.py"]) tests another server that
// speaks the same protocol, e.g. the real counting app's WebSocket server.
const path = require("path");
const { spawn } = require("child_process");
const Module = require("module");

const PORT = 18600;
process.env.AI_WS_URL = `ws://127.0.0.1:${PORT}/ws`;
const A = "192.168.1.22";
const B = "192.168.1.51";
const C = "192.168.1.53";
const IPS = [A, B, C];

// the real socketManager needs socket.io and a server; the test only wants what is pushed to the pages
const pushed = [];
const stubPath = require.resolve("../src/socket/socketManager");
require.cache[stubPath] = Object.assign(new Module(stubPath), { loaded: true, exports: { emitCrowdState: (p) => pushed.push(p) } });

let saved = null;
const memStore = { load: async () => (saved ? JSON.parse(JSON.stringify(saved)) : null), save: async (v) => { saved = v; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  " + detail}`);
  if (!ok) failures += 1;
}
async function until(fn, ms = 6000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(50); }
  return false;
}

let fake = null;
function startFake() {
  const custom = process.env.AI_SERVER_CMD ? JSON.parse(process.env.AI_SERVER_CMD) : [process.execPath, path.join(__dirname, "fake_ai_server.js")];
  fake = spawn(custom[0], [...custom.slice(1), "--port", String(PORT), "--cameras", IPS.join(",")], { stdio: ["pipe", "pipe", "inherit"] });
  fake.stdout.on("data", () => {});
  return sleep(process.env.AI_SERVER_CMD ? 2500 : 800);
}
const fakeSay = (line) => fake.stdin.write(line + "\n");
function stopFake() { return new Promise((r) => { fake.once("exit", r); fake.kill(); }); }

function freshModules() {
  for (const k of Object.keys(require.cache)) {
    if (k.includes(`${path.sep}crowdCounting${path.sep}`)) delete require.cache[k];
  }
  return { crowdState: require("../src/crowdCounting/crowdState"), aiLink: require("../src/crowdCounting/aiLink") };
}
const cam = (st, ip) => st.payload().cameras[ip];

(async () => {
  await startFake();
  let { crowdState, aiLink } = freshModules();
  await crowdState.load(memStore);
  crowdState.start();
  aiLink.start();

  check("connects and gets hello + counts", await until(() => crowdState.payload().ai_connected && crowdState.payload().cameras[A]));
  await until(() => cam(crowdState, A).active);
  check("cameras listed by IP with 0 counts and shown active", cam(crowdState, A).in === 0 && cam(crowdState, C).active === true && cam(crowdState, A).name === "CAM-22");

  fakeSay(`in ${A}`); fakeSay(`in ${A}`); fakeSay(`out ${B}`);
  await until(() => cam(crowdState, A).in === 2 && cam(crowdState, B).out === 1, 4000);
  check("IN / OUT follow the AI program's numbers, per camera", cam(crowdState, A).in === 2 && cam(crowdState, B).out === 1 && cam(crowdState, B).in === 0,
    JSON.stringify(crowdState.payload().cameras));
  check("camera occupancy = max(0, IN - OUT)", cam(crowdState, A).occupancy === 2 && cam(crowdState, B).occupancy === 0);
  await sleep(2200);
  check("the same numbers repeated every second are not added again", cam(crowdState, A).in === 2 && cam(crowdState, B).out === 1);

  // ---- Set Occupancy: the room's cameras (A, B) restart from 0 here AND in the AI program
  crowdState.setOccupancy("room1", 5, [A, B]);
  check("Set Occupancy zeroes the room's cameras at once and stores the number",
    cam(crowdState, A).in === 0 && cam(crowdState, B).out === 0 && crowdState.payload().room_base.room1 === 5);
  await sleep(2500);
  check("the AI program applied it and its numbers stay in line (still 0, not re-added)", cam(crowdState, A).in === 0 && cam(crowdState, B).out === 0,
    JSON.stringify(crowdState.payload().cameras));
  fakeSay(`in ${A}`); fakeSay(`in ${C}`);
  await until(() => cam(crowdState, A).in === 1 && cam(crowdState, C).in === 1, 4000);
  check("after the reset, new crossings count from 0", cam(crowdState, A).in === 1 && cam(crowdState, C).in === 1, JSON.stringify(crowdState.payload().cameras));

  // ---- backend restart while 3 more people cross
  await crowdState.flush();
  aiLink.stop();
  crowdState.stop();
  fakeSay(`in ${A}`); fakeSay(`in ${A}`); fakeSay(`out ${C}`);
  await sleep(300);
  ({ crowdState, aiLink } = freshModules());
  await crowdState.load(memStore);
  check("numbers restored from the saved state", cam(crowdState, A).in === 1 && cam(crowdState, C).in === 1 && crowdState.payload().room_base.room1 === 5);
  crowdState.start();
  aiLink.start();
  await until(() => cam(crowdState, A).in === 3 && cam(crowdState, C).out === 1, 12000);
  check("crossings during the backend's absence are added, each exactly once", cam(crowdState, A).in === 3 && cam(crowdState, C).out === 1,
    JSON.stringify(crowdState.payload().cameras));
  await sleep(1500);
  check("nothing counted twice afterwards", cam(crowdState, A).in === 3 && cam(crowdState, C).out === 1);

  // ---- the AI program restarts (new session, its numbers start from 0)
  const bBefore = cam(crowdState, B).in;
  await stopFake();
  check("AI program gone -> pages see it as not connected", await until(() => !crowdState.payload().ai_connected, 9000));
  check("cameras show inactive when the AI program is gone", Object.values(crowdState.payload().cameras).every((c) => !c.active));
  await sleep(1100);                       // the session id is a time stamp in seconds
  await startFake();
  fakeSay(`in ${B}`);
  await until(() => crowdState.payload().ai_connected && cam(crowdState, B).in === bBefore + 1, 14000);
  check("new AI session: old numbers kept, the new run's numbers added",
    cam(crowdState, B).in === bBefore + 1 && cam(crowdState, A).in === 3, JSON.stringify(crowdState.payload().cameras));

  // ---- Reset Count while the link to the AI program is down (it keeps counting meanwhile): its old numbers must not come back
  fakeSay(`in ${A}`); fakeSay(`in ${A}`); fakeSay(`in ${C}`);
  await until(() => cam(crowdState, A).in >= 2 && cam(crowdState, C).in >= 1, 6000);
  aiLink.stop();
  await until(() => !crowdState.payload().ai_connected, 9000);
  fakeSay(`in ${A}`);                      // counted while the backend cannot hear it
  await sleep(300);
  crowdState.resetAll();
  check("Reset Count zeroes everything and forgets set occupancy", Object.values(crowdState.payload().cameras).every((c) => c.in === 0 && c.out === 0)
    && Object.keys(crowdState.payload().room_base).length === 0);
  aiLink.start();
  await until(() => crowdState.payload().ai_connected, 14000);
  await sleep(4500);
  check("a reset made while the link was down reaches the AI program, and its old numbers are not added back",
    Object.values(crowdState.payload().cameras).every((c) => c.in === 0 && c.out === 0), JSON.stringify(crowdState.payload().cameras));
  fakeSay(`out ${C}`);
  await until(() => cam(crowdState, C).out === 1, 4000);
  check("then counting continues from 0", cam(crowdState, C).out === 1 && cam(crowdState, A).in === 0, JSON.stringify(crowdState.payload().cameras));

  check("live page updates were pushed", pushed.length > 3 && pushed[pushed.length - 1].type === "state" && !!pushed[pushed.length - 1].cameras);

  aiLink.stop();
  crowdState.stop();
  await stopFake();
  console.log(failures === 0 ? "\nALL PASSED" : `\n${failures} FAILED`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error("test crashed:", e); process.exit(2); });
