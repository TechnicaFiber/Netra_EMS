const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Zone = require("./zone");

const Subzone = sequelize.define("Subzone", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  subzoneName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  subzoneStart: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  subzoneStop: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
});

Subzone.belongsTo(Zone, { foreignKey: "zoneId" });

module.exports = Subzone;
