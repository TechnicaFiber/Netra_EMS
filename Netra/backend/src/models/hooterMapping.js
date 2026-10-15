const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Hooter = require("./hooter");
const Dts = require("./dts");
const Channel = require("./channel");
const Zone = require("./zone");
const HumiditySensor = require("./humiditySensor");
const SmokeSensor = require("./smokeSensor");

const HooterMapping = sequelize.define("HooterMapping", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },

  hooterId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },

  deviceId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  channelId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  zoneId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  humiditySensorId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },

  smokeSensorId: {
    type: DataTypes.INTEGER,
    allowNull: true
  }

});

HooterMapping.belongsTo(Hooter, { foreignKey: "hooterId" });

HooterMapping.belongsTo(Dts, { foreignKey: "deviceId" });

HooterMapping.belongsTo(Channel, { foreignKey: "channelId" });

HooterMapping.belongsTo(Zone, { foreignKey: "zoneId" });

HooterMapping.belongsTo(HumiditySensor, { foreignKey: "humiditySensorId" });

HooterMapping.belongsTo(SmokeSensor, { foreignKey: "smokeSensorId" });

module.exports = HooterMapping;