const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");
const { dtsConnectionType, dtsVersion } = require("../enums/dtsEnums");

const Dts = sequelize.define(
  "Dts",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
      unique: true,
      autoIncrement: true,
    },
    dtsName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    channelCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    totalZoneCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    imageUrl: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    connectionType: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    port: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    slaveId: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    com: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    version: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: {
        isValidVersion(value) {
          validateVersion(this.connectionType, value);
        },
      },
    },
    isDeleted: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    isOnline: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    }
  },
  {
    hooks: {
      afterUpdate: async (dts, options) => {
        if (dts.isDeleted) {
          const Channel = require("./channel");
          const channels = await Channel.findAll({ where: { deviceId: dts.id } });
          for (const channel of channels) {
            await channel.update({ isDeleted: true });
          }
        }
      },
    },
  }
);

function validateVersion(connectionType, version) {
  if (
    connectionType === dtsConnectionType.ETHERNET &&
    ![dtsVersion.VERSION_2_0, dtsVersion.VERSION_2_2].includes(version)
  ) {
    throw new Error(
      `Version must be either ${dtsVersion.VERSION_2_0} or ${dtsVersion.VERSION_2_2} for ${dtsConnectionType.ETHERNET}.`
    );
  }
}

module.exports = Dts;
