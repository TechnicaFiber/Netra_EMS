const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Dts = require("./dts");

const Channel = sequelize.define("Channel", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  channelName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  channelLength: {
    type: DataTypes.FLOAT,
    allowNull: false,
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  zoneCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  fibreAlarmStatus: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  fibreBrokeStatus: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  channelNumber: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  isDeleted: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
},
{
  hooks: {
    afterUpdate: async (channel, options) => {
      if (channel.isDeleted) {
        const Zone = require('./zone');
        await Zone.update(
          { isDeleted: true },
          { where: { channelId: channel.id } }
        );
      }
    },
  },
});

Channel.belongsTo(Dts, { foreignKey: "deviceId" });

module.exports = Channel;
