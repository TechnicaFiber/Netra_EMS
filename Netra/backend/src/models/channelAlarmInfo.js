const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const Channel = require("./channel");


const channelAlarmInfo = sequelize.define("channelAlarmInfo", {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  fault: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  FiberBreak: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  },
  fiberBreakPosition: {
    type: DataTypes.FLOAT,
    allowNull: true,
    defaultValue:0,
  }
});

channelAlarmInfo.belongsTo(Channel, { foreignKey: "channelId" });

module.exports = channelAlarmInfo;
