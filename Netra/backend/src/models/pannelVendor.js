const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const PannelVendor = sequelize.define('PannelVendor', {
    vendorName: {
        type: DataTypes.STRING,
        allowNull: false
    },
    model: {
        type: DataTypes.STRING,
        allowNull: false
    },
     configData: {
    type: DataTypes.JSON, // store entire Excel as JSON in this column
    allowNull: true,
  },
});

module.exports = PannelVendor;