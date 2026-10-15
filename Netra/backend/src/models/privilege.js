const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Privilege = sequelize.define('Privilege', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    privilegeName: {
        type: DataTypes.STRING,
        allowNull: false
    }
});

module.exports = Privilege;