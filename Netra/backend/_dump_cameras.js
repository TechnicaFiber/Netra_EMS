require("dotenv").config();
const db = require("./src/models/index");
const Camera = db.Camera || db.camera;
const CameraDetails = db.CameraDetails || db.cameraDetail;

if (!Camera) {
  console.log("Available model keys:", Object.keys(db));
  process.exit(1);
}

(async () => {
  const cameras = await Camera.findAll({
    where: { isDeleted: false },
    include: CameraDetails ? [{ model: CameraDetails, attributes: ["id", "name", "ip", "port", "type", "channelCount", "streamType"] }] : [],
  });
  for (const cam of cameras) {
    const d = cam.CameraDetail;
    console.log(JSON.stringify({
      camera_id: cam.id,
      camera_name: cam.name,
      connectionType: cam.connectionType,
      channel: cam.channel,
      roomId: cam.roomId,
      isOnline: cam.isOnline,
      hasStoredRtspLink: !!cam.rtsplink,
      ptz: cam.ptz,
      nvrId: cam.nvrId,
      nvr_ip: d ? d.ip : null,
      nvr_port: d ? d.port : null,
      nvr_type: d ? d.type : null,
      nvr_channelCount: d ? d.channelCount : null,
      nvr_streamType: d ? d.streamType : null,
    }));
  }
  process.exit(0);
})().catch(e => { console.error("ERROR", e.message); process.exit(1); });
