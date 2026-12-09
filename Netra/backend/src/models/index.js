const Role = require('./role');
const Privilege = require('./privilege');
const User = require('./user');
const RolePrivilege = require('./rolePrivilege');
const Dts = require('./dts');
const Channel = require('./channel');
const Zone = require('./zone');
const Subzone = require('./subzone');
const Alarm = require('./alarm');
const AlarmTimeline = require('./alarmTimeline');
const ZoneCoordinate = require('./zoneCoordinates');
const ZoneAlarmInfo = require('./zoneAlarmInfo');
const Temperature = require('./Temperature');
const Registry = require('./registry');
const Room = require('./room');
const HumiditySensor = require('./humiditySensor');
const SmokeSensor = require('./smokeSensor');
const Camera = require('./camera');
const SmokePanel = require('./SmokePanel');
const loopCard = require('./loopCard');
const channelAlarmInfo = require('./channelAlarmInfo');
const HumidityAlarm = require('./humidityAlarm');
const SmokeAlarm = require('./smokeAlarm');
const CameraDetails = require('./cameraDetail');
const Page = require('./page');
const Label = require('./label');
const PannelVendor = require('./pannelVendor');
const DeviceCameraMapping = require('./deviceCamereMapping');
const CameraPresets = require('./cameraPresets');
const DeviceType = require('./deviceType');
const CameraGroup = require('./cameraGroup');
const CameraView = require('./cameraView');
const Hooter = require('./hooter');
const HooterMapping = require('./hooterMapping');
const CrowdRoom = require('./crowdRoom');
const CrowdRoomCamera = require('./crowdRoomCamera');
const CrowdCameraLine = require('./crowdCameraLine');


Role.belongsToMany(Privilege, { through: RolePrivilege});
Privilege.belongsToMany(Role, { through: RolePrivilege});
Dts.hasMany(Channel,{foreignKey:"deviceId"});
Dts.hasMany(Registry,{foreignKey:"deviceId"});
Channel.hasMany(Zone, {foreignKey:"channelId"});
Channel.hasMany(channelAlarmInfo,{foreignKey:"channelId"});
Channel.hasMany(Alarm,{foreignKey:"channelId"})
Channel.hasMany(DeviceCameraMapping, {foreignKey:"channelId"});
Zone.hasMany(Subzone,{foreignKey:"zoneId"});
Zone.hasMany(ZoneCoordinate,{foreignKey:"zoneId"});
Zone.hasMany(ZoneAlarmInfo,{foreignKey:"zoneId"});
Zone.hasMany(Temperature,{foreignKey:"zoneId"})
Zone.hasMany(Alarm,{foreignKey:"zoneId"})
Alarm.hasMany(AlarmTimeline, { foreignKey: 'alarmId' });
Room.hasMany(HumiditySensor, { foreignKey: 'roomId' });
Room.hasMany(SmokeSensor, { foreignKey: 'roomId' });
Room.hasMany(Camera, { foreignKey: 'roomId' });
SmokePanel.hasMany(loopCard, {foreignKey: "panelId"})
loopCard.hasMany(SmokeSensor, {foreignKey: "loopCardId"})
HumiditySensor.hasMany(HumidityAlarm,{foreignKey : "humiditysensorId"})
SmokeSensor.hasMany(SmokeAlarm,{foreignKey:"smokeSensorId"})
SmokeAlarm.hasMany(AlarmTimeline, { foreignKey: 'smokealarmId' });
HumidityAlarm.hasMany(AlarmTimeline, { foreignKey: 'humidityalarmId' });
CameraDetails.hasMany(Camera, { foreignKey: 'nvrId' });
Page.hasMany(Label,{as : "labels",foreignKey : 'pageId'})
Page.hasMany(Label, {foreignKey : 'parentId'})
PannelVendor.hasMany(SmokePanel,{foreignKey : 'vendorId'})
Dts.hasMany(DeviceCameraMapping,{foreignKey:"deviceId"});
HumiditySensor.hasMany(DeviceCameraMapping,{foreignKey:"humiditysensorId"});
Camera.hasMany(DeviceCameraMapping,{foreignKey:"cameraId"});
SmokeSensor.hasMany(DeviceCameraMapping,{foreignKey:"smokeSensorId"})
Camera.hasMany(CameraPresets,{foreignKey:"cameraId"});
DeviceType.hasMany(DeviceCameraMapping,{foreignKey:"deviceTypeId"});
CameraGroup.hasMany(Camera,{foreignKey:"groupId"})
CameraView.hasMany(Camera,{foreignKey:"viewId"})
CameraPresets.hasMany(DeviceCameraMapping,{foreignKey:"cameraPresetId"});
Hooter.hasMany(HooterMapping, { foreignKey: "hooterId" });
Dts.hasMany(HooterMapping, { foreignKey: "deviceId" });
Channel.hasMany(HooterMapping, { foreignKey: "channelId" });
Zone.hasMany(HooterMapping, { foreignKey: "zoneId" });
HumiditySensor.hasMany(HooterMapping, { foreignKey: "humiditySensorId" });
SmokeSensor.hasMany(HooterMapping, { foreignKey: "smokeSensorId" });
SmokeAlarm.hasMany(AlarmTimeline, { as: 'LatestTimeline', foreignKey: 'smokealarmId' });
SmokeAlarm.hasMany(AlarmTimeline, { as: 'HistoryTimeline', foreignKey: 'smokealarmId' });
Alarm.hasMany(AlarmTimeline, {as: 'LatestTimeline',foreignKey: 'alarmId'});
Alarm.hasMany(AlarmTimeline, {as: 'HistoryTimeline',foreignKey: 'alarmId'});
HumidityAlarm.hasMany(AlarmTimeline, {as: "LatestTimeline",foreignKey: "humidityalarmId"});
HumidityAlarm.hasMany(AlarmTimeline, {as: "HistoryTimeline",foreignKey: "humidityalarmId"});
module.exports = {
    Role,
    User,
    Privilege,
    RolePrivilege,
    Dts,
    Channel,
    Zone,
    Subzone,
    ZoneCoordinate,
    Alarm,
    AlarmTimeline,
    ZoneAlarmInfo,
    Registry,
    Room,
    HumiditySensor,
    SmokeSensor,
    Camera,
    SmokePanel,
    loopCard,
    channelAlarmInfo,
    SmokeAlarm,
    HumidityAlarm,
    CameraDetails,
    Page,
    CameraGroup,
    CameraView,
    Hooter,
    CrowdRoom,
    CrowdRoomCamera,
    CrowdCameraLine
}