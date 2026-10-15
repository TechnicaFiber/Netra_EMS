const axios = require("axios");
const crypto = require("crypto");
const { getCameraById } = require("./cameraService");

function getDigestHeader(authDetails, method, uri) {
  const realm = authDetails.realm;
  const nonce = authDetails.nonce;
  const qop = authDetails.qop;
  const nc = "00000001";
  const cnonce = crypto.randomBytes(8).toString("hex");
  const ha1 = crypto
    .createHash("md5")
    .update(`${authDetails.username}:${realm}:${authDetails.password}`)
    .digest("hex");
  const ha2 = crypto.createHash("md5").update(`${method}:${uri}`).digest("hex");
  const response = crypto
    .createHash("md5")
    .update(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    .digest("hex");

  return `Digest username="${authDetails.username}", realm="${realm}", nonce="${nonce}", uri="${uri}", algorithm="MD5", response="${response}", qop=${qop}, nc=${nc}, cnonce="${cnonce}"`;
}

function parseDigestHeader(header) {
  const parts = header.match(/(\w+)="([^"]+)"/g);
  return parts.reduce((acc, part) => {
    const [key, value] = part.split("=");
    acc[key] = value.replace(/"/g, "");
    return acc;
  }, {});
}

async function controllCamera(data) {
  try {
    const { action, channel, code, arg1, arg2, arg3, cameraId } = data;
    const camera = await getCameraById(cameraId);
    const url = `http://${camera.CameraDetail.ip}/cgi-bin/ptz.cgi?action=${action}&channel=${channel}&code=${code}&arg1=${arg1}&arg2=${arg2}&arg3=${arg3}`;
    await axios.get(url).catch(async (error) => {
      const authHeader = error.response.headers["www-authenticate"];
      const authDetails = parseDigestHeader(authHeader);

      const config = {
        headers: {
          Authorization: getDigestHeader(
            {
              username: camera.CameraDetail.username,
              password: camera.CameraDetail.password,
              ...authDetails,
            },
            "GET",
            "/cgi-bin/ptz.cgi"
          ),
        },
      };

      const response = await axios.get(url, config);
      return response;
    });
  } catch (error) {
    throw new Error("Failed to Sent command");
  }
}

module.exports = { controllCamera };
