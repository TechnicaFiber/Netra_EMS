const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Channel = require("./channel");

const ChannelCoordinate = sequelize.define("ChannelCoordinate", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  channelId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  startX: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  startY: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  endX: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
  endY: {
    type: DataTypes.DOUBLE,
    allowNull: false,
  },
});

ChannelCoordinate.belongsTo(Channel, { foreignKey: "channelId" });

module.exports = ChannelCoordinate;
