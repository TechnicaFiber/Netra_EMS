const { Zone, Channel, Dts } = require("../models");

async function getDtsDetails(zoneId) {
  const zone = await Zone.findOne({
    where: { id: zoneId },
    include: [
      {
        model: Channel,
        include: [
          {
            model: Dts,
            attributes: ["connectionType", "version"]
          }
        ]
      }
    ]
  });

  return {
    connectionType: zone?.Channel?.Dt?.connectionType,
    version: zone?.Channel?.Dt?.version
  };
}

module.exports = {
    getDtsDetails
}