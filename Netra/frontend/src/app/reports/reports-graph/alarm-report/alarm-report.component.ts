import { Component, OnInit } from '@angular/core';
import { AlarmService } from 'src/app/Service/alarm.service';
import { ReportsService } from 'src/app/Service/reports.service';
import { SensorService } from 'src/app/Service/sensor.service';
import { SharedService } from 'src/app/Service/shared.service';
import { Chart, registerables } from 'chart.js';
import { filterData } from 'src/app/Shared/filter-dropdown/filter-dropdown.component';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
Chart.register(...registerables);
export interface  DTS{
  id:any;
  dtsName:string;
  channelCount:number
}

export interface Channel {
  channelid:any;
  channelName:string
}

export interface Zone{
  zoneid:any
  zoneName:any
}
type FilterKeys = 'channel' | 'zone' | 'alarmType' | 'currentStatus' | 'alarmAction' | 'escalatedTo';
@Component({
  selector: 'app-alarm-report',
  templateUrl: './alarm-report.component.html',
  styleUrls: ['./alarm-report.component.scss']
})
export class AlarmReportComponent  implements OnInit {
    selectedChart :string ='type'
validationError: string = '';
   sidebarOpen: boolean = true;
   deviceTypes: any[] = ['DTS','Smoke Sensor','Humidity Sensor'];
deviceNames: any[] = [];
channels: any[] = [];
zones: any[] = [];
alarmTypes: any[] = [];
users: any[] = [];
  DTSlist:DTS[]=[]
    Channellist: filterData[] = [];
  today: string = new Date().toISOString().split('T')[0];
  // Channellist:Channel[]=[]
  Zonelist:Zone[]=[]
  deviceId: any;
  dtsName: any;
  channelid: any;
  channelName: any;
  ZoneId:any
  ZoneName:any;
  humiditySensors: any[] = [];
alarmActions: any[] = [];
filters = {
  fromDate: null,
  toDate: null,
  fromTime: null,
  toTime: null,
  dateRange: null,
  timeRange: null,
  deviceType: null,
  deviceName: null,
  channel: [] as any[],
  zone: [] as any[],
  alarmType: [] as any[],
  currentStatus: [] as string[],
  alarmAction: [] as string[],
  escalatedTo: [] as any[]
};
barChart: any;
pieChart: any;
selectedView: 'type' | 'status' = 'type';
alarmSummary: any = {};
totalAlarms: number = 0;
isLoading: boolean = false;
constructor(private readonly sharedservice:SharedService,
      private reportservice:ReportsService,
      private sensorService:SensorService,
      private alarmService:AlarmService,
       private dtsService: DtsManagementService
  
){}
  ngOnInit(): void {
  }
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
resetDropdown(data: any[]) {
  if (!data) return;

  data.forEach(item => {
    item.checked = false;
  });
}

clearFilter() {
   this.validationError = '';
  this.dtsService.filterClearClicked.emit();

  this.filters = {
    fromDate: null,
    toDate: null,
    fromTime: null,
    toTime: null,
    dateRange: null,
    timeRange: null,
    deviceType: null,
    deviceName: null,
    channel: [],
    zone: [],
    alarmType: [],
    currentStatus: [],
    alarmAction: [],
    escalatedTo: []
  };

if (this.barChart) {
  this.barChart.destroy();
  this.barChart = null;
}

if (this.pieChart) {
  this.pieChart.destroy();
  this.pieChart = null;
}
this.alarmSummary = {
 
};
}
onDeviceTypeChange() {
  this.clearGraphs();
  this.dtsService.filterClearClicked.emit();
  this.deviceNames = [];
  this.channels = [];
  this.zones = [];

  this.filters.deviceName = null;
  this.filters.channel = [];
  this.filters.zone = [];
  this.filters.alarmAction = [];
  this.filters.alarmType = [];
  this.filters.currentStatus = [];
  this.filters.escalatedTo = [];

  this.alarmTypesDropdown = [];
  this.currentStatusDropdown = [];
  this.alarmActionDropdown = [];
  this.escalatedToDropdown = [];
  

  this.alarmTypes = [];
  this.alarmActions = [];
  this.users = [];
  this.Channellist = [];

   this.deviceId = null;
this.resetDropdown(this.channels);
this.resetDropdown(this.zones);
  this.getAlarmType();
this.getAlarmStatus();
this.getUsers();
  if (this.filters.deviceType === 'DTS') {
    this.getDTSlist();
  } 
  else if (this.filters.deviceType === 'Smoke Sensor') {
    this.getSmokeDevices();
  } 
  else if (this.filters.deviceType === 'Humidity Sensor') {
    this.getHumidityDevices();
  }
}
onDeviceSelect(device: any) {
  this.clearGraphs();
    if (!device) {
    this.deviceId = null;

    this.filters.channel = [];
    this.filters.zone = [];
 this.resetDropdown(this.channels);
    this.resetDropdown(this.zones);
    this.channels = [];
    this.zones = [];

    this.Channellist = [];

    return; 
  }
  this.deviceId = device.id;

  this.filters.channel = [];
  this.filters.zone = [];
 this.resetDropdown(this.channels);
  this.resetDropdown(this.zones);
  // Only DTS needs channel API
  if (this.filters.deviceType === 'DTS') {
    this.getChannellist();
  }
}
isDTS(): boolean {
  return this.filters.deviceType === 'DTS';
}

onChannelDropdownChange(selectedChannels: any[]) {
  this.clearGraphs();
  this.resetDropdown(this.zones);

console.log(selectedChannels)
this.filters.zone = [];
  this.zones = [];
  if (!selectedChannels || selectedChannels.length === 0) {
    this.zones = [];
     this.filters.channel = []; 
    return;
  }

  // remove "All"
  const actual = selectedChannels.filter(c => c.content !== 'All');

  if (!actual.length) {
     this.filters.channel = [];
    this.zones = [];
    return;
  }
   this.filters.channel = actual.map(c => c.id);


  // map content → real channel
  // const selectedChannel = this.Channellist.find(
  //   (c: any) => c.channelName === actual[0].content
  // );

  // if (selectedChannel) {
  //   this.channelid = selectedChannel.id;
  //   console.log(this.channelid)
  //   this.getZonelist(); 
  this.getZonelist(this.filters.channel);
  // }
}
getHumidityDevices() {
  this.sensorService.gethumiditylist().subscribe((response: any) => {
    this.humiditySensors = response.data;

    // directly assign
    this.deviceNames = this.humiditySensors;
  });
}
smokeSensors: any[] = [];

getSmokeDevices() {
  this.sensorService.getsmokesensorlist().subscribe((res: any) => {
    this.smokeSensors = res.data;

    // flatten sensors array
    this.deviceNames = this.smokeSensors.flatMap((d: any) => d.sensors || []);
  });
}
  getDTSlist(){
  this.sharedservice.getDTSlist().subscribe((response:any)=>{
    this.DTSlist = response.data
    this.deviceNames = this.DTSlist;
    this.channels = [];
    this.zones = [];
  })
  }


  getChannellist(){
    let payload ={
       "deviceId":this.deviceId
    }
  this.sharedservice.getChannellist(payload).subscribe((response:any)=>{
    this.Channellist= response.data
//  this.channels = response.data;
 this.filter();
    this.zones = [];
  })
  }
prepareZones() {
  const zoneDropdown: any[] = [];

  if (this.zones) {
    this.zones.forEach((z: any) => {
      zoneDropdown.push({
        content: z.zoneName,
        checked: false,
        id: z.id
      });
    });

    zoneDropdown.unshift({ content: 'All', checked: false });
  }

  this.zones = zoneDropdown;
}

  getZonelist(channelIds: any[]){
    let payload ={
      channelId:channelIds
    }
    this.reportservice.getZoneURL(payload).subscribe((response:any)=>{
 this.zones = response.data;    
 this.prepareZones();
    })
  }
  onZoneDropdownChange(selectedZones: any[]) {
this.clearGraphs();
  if (!selectedZones || selectedZones.length === 0) {
    this.filters.zone = [];
    return;
  }

  const actual = selectedZones.filter(z => z.content !== 'All');

  if (!actual.length) {
    this.filters.zone = [];
    return;
  }
   this.filters.zone = actual.map(z => z.id);

  // this.filters.zone = actual.map(z => ({
  //   id: z.id,
  // }));
}
alarmTypesDropdown: any[] = [];

prepareAlarmTypes() {
  this.alarmTypesDropdown = [];

  if (this.alarmTypes) {
    this.alarmTypes.forEach((a: any) => {
       const formattedName =
a.charAt(0).toUpperCase() + a.slice(1)   ;
   this.alarmTypesDropdown.push({
        content:formattedName,
        checked: false,
        id:a.id
      });
    });

    this.alarmTypesDropdown.unshift({ content: 'All', checked: false });
  }
}
onAlarmTypeDropdownChange(selectedTypes: any[]) {
  this.clearGraphs();

  if (!selectedTypes || selectedTypes.length === 0) {
    this.filters.alarmType = [];
    return;
  }

  const actual = selectedTypes.filter(a => a.content !== 'All');

  if (!actual.length) {
    this.filters.alarmType = [];
    return;
  }

  this.filters.alarmType = actual.map(a => a.content);
}
getAlarmStatus() {
   const payload = {
    deviceType: this.filters.deviceType
  };

  this.reportservice.getAlarmStatus(payload).subscribe((res: any) => {
    console.log(res)
    this.alarmActions = res.data;
    this.prepareCurrentStatus();
    this.prepareAlarmAction();  
  });
}
currentStatusDropdown: any[] = [];

prepareCurrentStatus() {
  this.currentStatusDropdown = [];

  if (this.alarmActions) {
    this.alarmActions.forEach((s: any) => {
      this.currentStatusDropdown.push({
        content: s,
        checked: false,
        id:s.id
      });
    });

    this.currentStatusDropdown.unshift({ content: 'All', checked: false });
  }
}
onCurrentStatusDropdownChange(selected: any[]) {
this.clearGraphs();
  if (!selected || selected.length === 0) {
    this.filters.currentStatus = [];
    return;
  }

  const actual = selected.filter(s => s.content !== 'All');

  if (!actual.length) {
    this.filters.currentStatus = [];
    return;
  }

  this.filters.currentStatus = actual.map(s => s.content);
}
alarmActionDropdown: any[] = [];

prepareAlarmAction() {
  this.alarmActionDropdown = [];

  if (this.alarmActions) {
    this.alarmActions.forEach((a: any) => {
      this.alarmActionDropdown.push({
        content: a,
        checked: false,
        id:a.id
      });
    });

    this.alarmActionDropdown.unshift({ content: 'All', checked: false });
  }
}
onAlarmActionDropdownChange(selected: any[]) {
this.clearGraphs();
  if (!selected || selected.length === 0) {
    this.filters.alarmAction = [];
    return;
  }

  const actual = selected.filter(a => a.content !== 'All');

  if (!actual.length) {
    this.filters.alarmAction = [];
    return;
  }

  this.filters.alarmAction = actual.map(a => a.content);
}
getUsers() {
     let payload={
      "manager":true
    }
  this.alarmService.getUserList(payload).subscribe({
    next: (res: any) => {
      console.log(res)
      this.users = res?.message?.data || [];   
        this.prepareEscalatedTo();
    },
    error: (err) => {
      console.error('Error fetching users', err);
    }
  });
}
getAlarmType() {
   const payload = {
    deviceType: this.filters.deviceType
  };
  this.reportservice.getALarmType(payload).subscribe({
    next: (res: any) => {
      console.log(res)
      this.alarmTypes = res?.data || [];   
        this.prepareAlarmTypes();
    },
    error: (err) => {
      console.error('Error fetching users', err);
    }
  });
}
escalatedToDropdown: any[] = [];

prepareEscalatedTo() {
  this.escalatedToDropdown = [];

  if (this.users) {
    this.users.forEach((u: any) => {
      this.escalatedToDropdown.push({
        content: u.userName,
        checked: false,
        id: u.id
      });
    });

    this.escalatedToDropdown.unshift({ content: 'All', checked: false });
  }
}
onEscalatedToDropdownChange(selected: any[]) {
  this.clearGraphs();

  if (!selected || selected.length === 0) {
    this.filters.escalatedTo = [];
    return;
  }

  const actual = selected.filter(u => u.content !== 'All');

  if (!actual.length) {
    this.filters.escalatedTo = [];
    return;
  }

  this.filters.escalatedTo = actual.map(u => u.id);
}
filter() {
  this.channels = [];
 
  if (this.Channellist) {
    this.Channellist.forEach((item: any) => {
      console.log(item)
      this.channels.push({ content: item.channelName, checked: false,id:item.id
        
      });
    });
    this.channels.unshift({ content: 'All', checked: false });
  }
  console.log(this.channels,"channellist")
  // this.dtsService.filterClearClicked.emit();

}

//  onChannelChange(selectedChannels: any[]) {
//   let selected = this.filters.channel || [];
  
//  if (!selectedChannels?.length) {
//     this.zones = [];
//     return;
//   }

//   // take first channel (or loop if needed)
//   this.channelid = selectedChannels[0].channelid;

//   this.getZonelist();
//   const hasAll = selected.includes('ALL');

//   // CASE 1: User clicked "Select All"
//   if (hasAll && selected.length === 1) {
//     this.filters.channel = [...this.channels, 'ALL'];
//     return;
//   }

//   // CASE 2: User unchecks something when ALL was selected
//   if (!hasAll && selected.length < this.channels.length) {
//     this.filters.channel = selected.filter(v => v !== 'ALL');
//     return;
//   }

//   // CASE 3: User manually selected all items
//   if (selected.length === this.channels.length) {
//     this.filters.channel = [...this.channels, 'ALL'];
//     return;
//   }
// }
applyFilter() {
   this.validateFields();
if (this.validationError) {
    return;
  }if (
  !this.filters.deviceType ||
  !this.filters.deviceName
) {
  this.validationError =
    'Device Type and Device Name are mandatory';
  return;
}

// DTS specific validation
// if (
//   this.filters.deviceType === 'DTS' &&
//   (
//     !this.filters.channel?.length ||
//     !this.filters.zone?.length
//   )
// ) {
//   this.validationError =
//     'Channel and Zone are mandatory for DTS';
//   return;
// }

  // validation passed → clear error
  this.validationError = '';
  let payload: any = {};

  if (this.deviceId) {
    if (this.filters.deviceType === 'Smoke Sensor') {
      payload.smokeSensorId = this.deviceId;
      payload.deviceType = 'Smoke';
    }

    else if (this.filters.deviceType === 'DTS') {
      payload.dtsId = this.deviceId;
      payload.deviceType = 'DTS';
    }

    else if (this.filters.deviceType === 'Humidity Sensor') {
      payload.humiditysensorId = this.deviceId;
      payload.deviceType = 'Humidity';
    }
  }

if (this.filters.alarmAction?.length) {
  payload.alarmAction = this.filters.alarmAction;
}

if (this.filters.currentStatus?.length) {
  payload.currentStatus = this.filters.currentStatus;
}

// if (this.filters.alarmType?.length) {
//   payload.alarmTypes = this.filters.alarmType;
// }
if (this.filters.alarmType?.length) {

  payload.alarmTypes =
    this.filters.deviceType === 'Humidity Sensor'
      ? this.filters.alarmType.map((x: string) => x.toLowerCase())
      : this.filters.alarmType;

}

if (this.filters.channel?.length) {
  payload.channelId = this.filters.channel;
}

if (this.filters.zone?.length) {
  payload.zoneId = this.filters.zone;
}

if (this.filters.escalatedTo?.length) {
  payload.escalatedTo = this.filters.escalatedTo;
}
payload.reportType = this.selectedView === 'type' ? 'alarmType' : 'alarmStatus';
  if (this.filters.fromDate) payload.fromDate = this.filters.fromDate;
  if (this.filters.toDate) payload.toDate = this.filters.toDate;
  if (this.filters.fromTime) payload.fromTime = this.filters.fromTime;
  if (this.filters.toTime) payload.toTime = this.filters.toTime;

  console.log('FILTER PAYLOAD:', payload);
this.isLoading = true;

this.reportservice.applyClick(payload).subscribe({

  next: (res: any) => {

    console.log(res);

    this.isLoading = false;

    const responseData = res?.data || {};

    let pieData: any[] = [];
    let barData: any[] = [];

  
    if (responseData.pieChart) {

      pieData = responseData.pieChart || [];
      barData = responseData.barChart || [];

    }

 
    // SENSOR RESPONSE
    else {

      pieData = responseData.data || [];

      if (this.selectedView === 'type') {

        barData = [
          {
            zoneName: 'Sensors',
            alarms: pieData.map((x: any) => ({
              alarmType: x.alarmType,
              count: Number(x.count)
            }))
          }
        ];

      } else {

        barData = [
          {
            zoneName: 'Sensors',
            statuses: pieData.map((x: any) => ({
              alarmStatus: x.alarmStatus,
              count: Number(x.count)
            }))
          }
        ];

      }
    }

 
    // NO DATA CONDITION
    if (!pieData.length) {

      this.alarmSummary = [];
      this.totalAlarms = 0;

      if (this.barChart) {
        this.barChart.destroy();
      }

      if (this.pieChart) {
        this.pieChart.destroy();
      }

      return;
    }

    // SUMMARY
    this.alarmSummary = [];

    let total = 0;

    pieData.forEach((d: any) => {

      // const label = this.selectedView === 'type'
      //   ? d.alarmType
      //   : d.alarmStatus;
let label = this.selectedView === 'type'
  ? d.alarmType
  : d.alarmStatus;

if (label === 'Maximum Temperature Alarm') {
  label = 'Maximum Temperature';
}

if (label === 'Minimum Temperature Alarm') {
  label = 'Minimum Temperature';
}
      this.alarmSummary.push({
label: this.formatLabel(label),
        value: Number(d.count)
      });

      total += Number(d.count || 0);
    });

    this.totalAlarms = total;

    // PIE CHART
    const labels = pieData.map((d: any) =>
    this.formatLabel(
    this.selectedView === 'type'
      ? d.alarmType
      : d.alarmStatus
  )
    );

    const counts = pieData.map((d: any) =>
      Number(d.count)
    );

    const percentages = pieData.map((d: any) =>
      Number(d.percentage || 0)
    );

    // RENDER CHARTS
    this.renderBarChart(barData);

    this.renderPieChart(
      labels,
      counts,
      percentages
    );
  },

  error: (err: any) => {

    console.error(err);

    this.isLoading = false;

    this.alarmSummary = [];
    this.totalAlarms = 0;

    if (this.barChart) {
      this.barChart.destroy();
    }

    if (this.pieChart) {
      this.pieChart.destroy();
    }

    // this.validationError =
    //   'Failed to load report data';
  }

});
}
formatLabel(label: string): string {
   if (label === 'Reset from EMS') {
    return 'Reset from EMS';
  }

  if (label === 'Reset from DTS') {
    return 'Reset from DTS';
  }

  return label
    ?.toLowerCase()
    .replace(/\b\w/g, c => c.toUpperCase());
}


renderBarChart(barData: any[]) {

  if (this.barChart) {
    this.barChart.destroy();
  }

  const getColor = (type: string) => {
    const t = type.toLowerCase();

    // Alarm Types
    if (t.includes('maximum')) return '#FF8C42';
    if (t.includes('minimum')) return '#22C55E';
    if (t.includes('rate')) return '#9CA3AF';
    if (t.includes('deviation')) return '#7f68b7ff';
    if (t.includes('fiber') || t.includes('fibre')) return '#EF4444';
    if (t.includes('pre')) return '#3B82F6';
    if (t.includes('humidity')) return '#3bf6f6ff';
    if (t.includes('temperature')) return '#f6be3bff';

    // Alarm Status
    // if (t.includes('cleared')) return '#22C55E';
    //     if (t.includes('unacknowledge')) return '#F97316';

    // if (t.includes('acknowledge')) return '#3B82F6';
    // if (t.includes('escalate')) return '#EF4444';
    const status = t.trim();

switch (status) {
  case 'acknowledge':
    return '#3B82F6'; // Blue

  case 'unacknowledge':
    return '#F97316'; // Orange

  case 'cleared':
    return '#22C55E'; // Green

  case 'escalate':
    return '#EF4444'; // Red
}

    // if (t.includes('reset') && t.includes('ems')) return '#392a5dff'; // Purple
// if (t.includes('reset') && t.includes('dts')) return '#EC4899'; // Pink
if (t.includes('reset from ems')) return '#392a5dff';
if (t.includes('reset from dts')) return '#EC4899';
    if (t.includes('reset')) return '#8B5CF6';

    return '#999';
  };

  // X-axis labels
const labels =
  this.filters.deviceType === 'DTS'
    ? barData.map((x: any) =>   x.zoneName || x.channelName || 'Unknown')
    : [''];  // Dynamic key
  const key = this.selectedView === 'type'
    ? 'alarms'
    : 'statuses';

  // Get unique alarm types/statuses
  const uniqueItems = [
    ...new Set(
      barData.flatMap((x: any) =>
        (x[key] || []).map((a: any) =>
          this.selectedView === 'type'
            ? a.alarmType
            : a.alarmStatus
        )
      )
    )
  ];

  // Create datasets
  const datasets = uniqueItems.map((item: any) => {

    return {
label: (() => {

  let formatted = this.formatLabel(item);

  if (formatted === 'Maximum Temperature Alarm') {
    return 'Maximum Temperature';
  }

  if (formatted === 'Minimum Temperature Alarm') {
    return 'Minimum Temperature';
  }

  return formatted;

})(),
      data: barData.map((channel: any) => {

        const found = (channel[key] || []).find((a: any) =>
          this.selectedView === 'type'
            ? a.alarmType === item
            : a.alarmStatus === item
        );

        return found ? found.count : 0;
      }),
      backgroundColor: getColor(item)
    };
  });

  this.barChart = new Chart('barChart', {
    type: 'bar',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
           align: 'center',
  labels: {
    boxWidth: 12,
    boxHeight: 12,
    padding: 8,
    font: {
      size: 11
    }
  }
        }
      },
      scales: {
        x: {
          title: {
            display: true,
text:
  this.filters.deviceType === 'DTS'
    ?(
        barData?.[0]?.zoneName
          ? 'Zones'
          : 'Channels'
      )
    : ''        
  
  }
        },
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: 'Number of Alarms'
          }
        }
      }
    }
  });
}
renderPieChart(labels: string[], data: number[],percentages: number[]) {

  if (this.pieChart) {
    this.pieChart.destroy();
  }

  this.pieChart = new Chart('pieChart', {
    type: 'pie',
    data: {
   labels: labels.map(label => {

  if (label === 'Maximum Temperature Alarm') {
    return 'Maximum Temperature';
  }

  if (label === 'Minimum Temperature Alarm') {
    return 'Minimum Temperature';
  }

  return label;
}),
      datasets: [{
        data: data,
        spacing: 0,
  hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'point',
    intersect: true
  },
        plugins: {
        legend: {
          position: 'top',   
         align: 'center',
  labels: {
    boxWidth: 12,
    boxHeight: 12,
    padding: 8,
    font: {
      size: 10,
    }}
        },
       tooltip: {
  callbacks: {
     title: () => '',
    label: (context: any) => {

      return `${context.label}: ${percentages[context.dataIndex]}%`;
    }
  }
}
      }
    }
    
  });
  setTimeout(() => {
  this.pieChart.resize();
}, 100);
}

onViewChange() {
  this.clearGraphs();
 this.applyFilter(); 
}

   getMinToDate(): string | null {
     return this.filters.fromDate
    ? new Date(this.filters.fromDate).toISOString().split('T')[0]
    : null;
  }
  validateFields() {
    this.validationError = '';
      if (
    this.filters.fromDate &&
    this.filters.toDate &&
    this.filters.fromDate > this.filters.toDate
  ) {
    this.validationError = 'From Date cannot be greater than To Date';
    return;
  }
  if (
    this.filters.fromDate &&
    this.filters.toDate &&
    this.filters.fromTime &&
    this.filters.toTime &&
    this.filters.deviceType &&
    this.filters.deviceName
  ) {
    this.validationError = '';
  }
}
clearGraphs() {

  this.alarmSummary = [];
  this.totalAlarms = 0;

  if (this.barChart) {
    this.barChart.destroy();
    this.barChart = null;
  }

  if (this.pieChart) {
    this.pieChart.destroy();
    this.pieChart = null;
  }
}
}
