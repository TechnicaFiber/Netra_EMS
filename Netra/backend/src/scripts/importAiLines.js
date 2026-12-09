// One-time import of the counting lines that were set in the AI program's site JSON
// (configs/sites/overhead_6cams.json) into NETRA (table CrowdCameraLines), matched by camera IP.
// After this, lines are set only in NETRA: Crowd Counting > Add Room & Camera > Configure Line.
//
//   cd backend && node src/scripts/importAiLines.js /path/to/overhead_6cams.json [--overwrite]
//
// A camera that already has a line in NETRA is left as it is, unless --overwrite is given.
require("dotenv").config();
const fs = require("fs");
const sequelize = require("../config/database");
// through the model index, in the same order as the backend (the models require each other)
const { Camera, CameraDetails, CrowdCameraLine } = require("../models");

function ipOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

async function main() {
  const file = process.argv[2];
  const overwrite = process.argv.includes("--overwrite");
  if (!file) {
    console.error("usage: node src/scripts/importAiLines.js <site.json> [--overwrite]");
    process.exit(2);
  }
  const site = JSON.parse(fs.readFileSync(file, "utf8"));
  const aiCams = [];
  for (const room of site.rooms || []) {
    for (const door of room.doors || []) {
      for (const cam of door.cameras || []) aiCams.push(cam);
    }
  }

  await CrowdCameraLine.sync();     // the table exists once the new backend has started; create it if not
  const cameras = await Camera.findAll({ where: { isDeleted: false }, include: [CameraDetails] });
  let done = 0;
  for (const cam of aiCams) {
    const ip = ipOf(cam.rtsp_url);
    const label = `${cam.name || cam.camera_id} (${ip})`;
    const l = cam.line;
    if (!ip || !l) { console.log(`skip ${label}: no IP or no line`); continue; }
    const match = cameras.filter((c) => c.CameraDetail && !c.CameraDetail.isDeleted && c.CameraDetail.ip === ip);
    if (match.length === 0) { console.log(`skip ${label}: no NETRA camera with this IP`); continue; }
    if (match.length > 1) { console.log(`skip ${label}: ${match.length} NETRA cameras have this IP`); continue; }
    const target = match[0];
    const existing = await CrowdCameraLine.findOne({ where: { cameraId: target.id } });
    if (existing && !overwrite) { console.log(`keep ${label}: NETRA camera ${target.id} "${target.name}" already has a line`); continue; }
    await CrowdCameraLine.upsert({
      cameraId: target.id, x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, invert: !!cam.invert,
    });
    console.log(`line set: ${label} -> NETRA camera ${target.id} "${target.name}"${cam.invert ? " (invert)" : ""}`);
    done += 1;
  }
  console.log(`${done} line(s) imported.`);
  await sequelize.close();
}

main().catch((err) => {
  console.error("Import failed:", err.message);
  process.exit(1);
});
