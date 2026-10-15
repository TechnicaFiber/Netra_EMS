const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Hooter = sequelize.define(
  "Hooter",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
      unique: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    isOnline: {
          type: DataTypes.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        }
}
);


module.exports = Hooter;
