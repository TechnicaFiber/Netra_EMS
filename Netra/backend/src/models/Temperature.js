const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Zone = require("./zone");

const Temperature = sequelize.define('Temperature', {

  maximumvalue: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  temperatureratevalue: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  deviationvalue: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  AverageValue: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  MaxTempPosition: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  minimumvalue: {
    type: DataTypes.FLOAT,
    allowNull: true
  },
  minimumPosition: {
    type: DataTypes.FLOAT,
    allowNull: true
  }
},
 {
    indexes: [
      {
        name: "idx_temperature_zone_createdat",
        fields: ["zoneId", "createdAt"]
      }
    ]
  }
);
Temperature.belongsTo(Zone, { foreignKey: "zoneId" });

module.exports = Temperature;
