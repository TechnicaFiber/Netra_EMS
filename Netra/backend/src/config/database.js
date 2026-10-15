const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  dialect: 'postgres',
  logging: false,
  // Sequelize's default (max: 5) is shared by every scheduler job AND every live API
  // request. Several scheduler jobs fire on the same 5s tick, and the camera/hooter
  // status checks now run their per-device queries concurrently (see
  // healthCheckController.js) -- a small pool would queue those bursts behind live
  // dashboard traffic. Postgres allows up to 100 connections (confirmed), so there is
  // plenty of headroom to size this for real concurrent demand.
  pool: {
    max: 20,
    min: 2,
    acquire: 30000,
    idle: 10000,
  },
});

module.exports = sequelize;
