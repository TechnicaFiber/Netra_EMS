const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Zone = require("./zone");

const ZoneCoordinate = sequelize.define("ZoneCoordinate", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  zoneId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  zoneStartX: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  zoneStartY: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  zoneStopX: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  zoneStopY: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
});

ZoneCoordinate.belongsTo(Zone, { foreignKey: "zoneId" });

module.exports = ZoneCoordinate;
