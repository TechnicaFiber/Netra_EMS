const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

// Key/value store for the live crowd counting: one row, key "state", holds the running
// per-camera IN / OUT counts, the "set occupancy" of every room and the position (session +
// sequence number) of the last event received from the AI program. Saved every few seconds
// and read back when the backend starts, so a backend restart loses nothing.
// (key is the primary key on purpose: a "unique: true" column piles up duplicate
// constraints every time sequelize.sync({ alter: true }) runs.)
const CrowdCounterState = sequelize.define("CrowdCounterState", {
  key: {
    type: DataTypes.STRING,
    primaryKey: true,
    allowNull: false,
  },
  value: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
});

module.exports = CrowdCounterState;
