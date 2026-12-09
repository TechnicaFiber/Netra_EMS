// Production build (used by the Jetson installer).
// Every URL is built from the address the browser used to open NETRA,
// so the same build works on any device (http://192.168.1.35, http://localhost, ...).
const host = typeof window !== "undefined" ? window.location.hostname : "localhost";
const backend = `http://${host}:3000`;

export const environment = {
    production: true,
    apiUrl: backend,
    imageUrl: backend,
    socketUrl: backend,
    cameraAPIUrl: `ws://${host}:2000`,
    cameraFlirUrl: `ws://${host}:3000/webrtc`,
    countingApiUrl: `http://${host}:4100`
  };
