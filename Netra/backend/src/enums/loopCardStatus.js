const panelStatusMappings = {
  mainsStatus: {
    19: "Mains Fail",
    "0c": "Mains Normal",
  },
  batteryStatus: {
    "1b": "Battery Fail",
    "0d": "Battery Normal",
    "1a": "Battery Low",
  },
  chargerStatus: {
    "1c": "Charger Fail",
    "0e": "Charger Normal",
  },
  nac1Status: {
    "0f": "NAC 1 Normal",
    "1d": "NAC 1 Open",
    "1e": "NAC 1 Short",
  },
  nac2Status: {
    10: "NAC 2 Normal",
    "1f": "NAC 2 Open",
    20: "NAC 2 Short",
  },
};

module.exports = { panelStatusMappings };
