const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const emailconfig = sequelize.define("emailconfig", {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true
    },
    host: {
        type: DataTypes.STRING,
        allowNull: false
    },
    port: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    secure: {
        type: DataTypes.BOOLEAN,
        allowNull: false
    },
    auth_user: {
        type: DataTypes.STRING,
        allowNull: false
    },
    auth_password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    tls_rejectUnauthorized: {
        type: DataTypes.BOOLEAN,
        allowNull: false
    },
    senderAddress:{
        type: DataTypes.STRING,
        allowNull: false
    } 
});

module.exports = emailconfig;
