const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Page = require('./page');
const Dts = require('./dts');
const SmokeSensor = require('./smokeSensor');
const HumiditySensor = require('./humiditySensor');
const Camera = require('./camera');

const SensorIcon = sequelize.define('SensorIcon', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: "sensor name"
    },
    x: {
        type: DataTypes.DOUBLE,
        allowNull: false
    },
    y: {
        type: DataTypes.DOUBLE,
        allowNull: false
    },
    type: {
        type: DataTypes.STRING,
        allowNull: true
    },
    sensorId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    pageId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: Page,
            key: 'id'
        }
    }
});

Page.hasMany(SensorIcon, { as: 'sensors', foreignKey: 'pageId' });
SensorIcon.belongsTo(Page, { foreignKey: 'pageId' });

SensorIcon.belongsTo(Dts, { foreignKey: 'sensorId', constraints: false, as: 'DTS' });
SensorIcon.belongsTo(SmokeSensor, { foreignKey: 'sensorId', constraints: false, as: 'Smoke' });
SensorIcon.belongsTo(HumiditySensor, { foreignKey: 'sensorId', constraints: false, as: 'Humidity' });
SensorIcon.belongsTo(Camera, { foreignKey: 'sensorId', constraints: false, as: 'Camera' });

module.exports = SensorIcon;
