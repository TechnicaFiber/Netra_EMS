const dtsVersion = {
  VERSION_2_0: "2.0",
  VERSION_2_2: "2.2",
};

const dtsConnectionType = {
  ETHERNET: "Ethernet",
  RTU: "RTU",
};

Object.freeze(dtsVersion);
Object.freeze(dtsConnectionType);

module.exports = {
  dtsVersion,
  dtsConnectionType,
};
