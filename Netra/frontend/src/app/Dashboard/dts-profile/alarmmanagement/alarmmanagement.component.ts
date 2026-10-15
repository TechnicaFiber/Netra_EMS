import { AfterViewInit, ChangeDetectorRef, Component, Input, ViewChild } from '@angular/core';
import {  MatDialog } from '@angular/material/dialog';
import { ActiondialogComponent } from '../actiondialog/actiondialog.component';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';
import { AlarmService } from 'src/app/Service/alarm.service';
import { ResetallComponent } from '../../dtsList/resetall/resetall.component';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { DtsHeaderComponent } from 'src/app/Shared/shared/dts-header/dts-header.component';
import { SensorService } from 'src/app/Service/sensor.service';

@Component({
  selector: 'app-alarmmanagement',
  templateUrl: './alarmmanagement.component.html',
  styleUrls: ['./alarmmanagement.component.scss'],
})
export class AlarmmanagementComponent implements AfterViewInit{
  @Input() streamTitle: any;
  @Input() channelId:any
  @ViewChild(MatPaginator) paginator!: MatPaginator
  dataSource = new MatTableDataSource<Alarm>()
  @ViewChild(DtsHeaderComponent, { static: false }) headerComponent!: DtsHeaderComponent;
  deviceTypes = ['DTS', 'Smoke Sensor', 'Humidity Sensor'];
  selectedDeviceType: string | null = 'DTS';
  responseStatus:any
  roleId:any
   DTSlist:DTS[]=[];
   DTSstreamname:any
   selectedDTS:any="";
   Channellist:Channel[]=[]
   channelfirstName:any
   channelNamefirst:any
   selectedchannel:any=""
   deviceId:any=""
   private socket:any
   firstDTS:any
   firstDTSIp:any
   firstDTSPort:any
   firstDTSChannelcount:any
   isRed:Boolean=false
   selectedChannelId:any

   fibreStatus:any;
   AlarmStatus:any
   systemStatus:any;
   Alarmlist!:Alarm[]
   zoneDetails:zone[]=[]
   alarmcount:any
   loggedInUserId=Number( localStorage.getItem("userId"))
   deviceNames: Array<{ id: number; name: string }> = [];

   smokeSensorList = [
    { id: 1, name: 'Smoke Sensor 1' },
    { id: 2, name: 'Smoke Sensor 2' }
  ];
  humiditySensorList: Array<{ id: number; name: string }> = [];

  
  selectedSmokeSensor: { id: number, name: string } | null = null;
  selectedHumiditySensor: { id: number, name: string } | null = null;
  
  
  constructor(public dialog: MatDialog,private readonly sharedservice: SharedService,
    private readonly socketservice:SocketService,private alarmservice:AlarmService,
     private dashboardservice:DashboardService,private cdr: ChangeDetectorRef,
    private sensorService:SensorService){
      this.getroleId();
  
      
      this.getSocketData();
  }
  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator
  }

  ngOnInit(){
    this.getDTSstream();
    this.getSocketData();
  }


  onDeviceSelect(device: string) {
    this.selectedDeviceType = device;
    console.log("Selected Device Type:", device);
  this.dataSource.data=[];
    if (device === 'DTS') {
      this.getDTSstream();
    } else if (device === 'Smoke Sensor') {
      this.getSmokeSensors();
    } else if (device === 'Humidity Sensor') {
      this.getHumiditySensors();
    } else {
      this.DTSstreamname = '';
      this.channelNamefirst = '';
    }
  }

  displayedColumns: string[] = [
    'alarmType',
'alarmValue',
'direction',
    'channelName',
    'zoneName',
'alarmposition',
'alarmStatus',
'personResponsible',
'comment',
'Action'
  ];

getroleId(){
   this.roleId = this.sharedservice.getroleId();
  this.roleId = this.roleId
  console.log(this.roleId);
}
getSmokeSensors() {
  this.sensorService.getsmokesensorlist().subscribe((response: any) => {
    this.deviceNames = response.data.flatMap((panel: any) =>
      (panel.sensors || [])
        .filter((s: any) => s.sensorType?.toLowerCase() === 'smoke')
        .map((s: any) => ({ id: s.id, name: s.name }))
    );  
      console.log("Smoke Sensors:", this.smokeSensorList);
    if (this.deviceNames.length > 0) {
      this.selectedSmokeSensor = this.deviceNames[0];
      this.onSmokeSensorSelect(this.selectedSmokeSensor);
    }
  });
  
}

getHumiditySensors() {
  this.sensorService.gethumiditylist().subscribe((response: any) => {
    this.humiditySensorList = response.data.map((d: any) => ({ id: d.id, name: d.name }));
    console.log("Humidity Sensors:", this.humiditySensorList);
    if (this.humiditySensorList.length > 0) {
      this.selectedHumiditySensor = this.humiditySensorList[0];
      this.onHumiditySensorSelect(this.selectedHumiditySensor);
    }
  });
}


  getDTSstream(){
    this.sharedservice.getDTSlist().subscribe((response:any)=>{
       this.DTSlist = response.data
       this.testchannel(this.DTSlist[0])
      if(this.DTSlist.length>0){
        const defaultDts=this.DTSlist[0]
        this.selectedStream(defaultDts)
      }
    })
  }

  testchannel(element:any){
    this.deviceId=element.id
    
    this.firstDTSIp=element.ipAddress
    this.firstDTSPort=element.port
    this.firstDTSChannelcount=element.channelCount
    this.getChannellist();
   
  }

  dtsID:any=''
  selectedStream(element:any):void{
    this.deviceId=element.id
    this.DTSstreamname=element.dtsName
    this.firstDTSIp=element.ipAddress
    this.firstDTSPort=element.port
    this.firstDTSChannelcount=element.channelCount
    console.log(element.id);
    this.dtsID=element.id
    this.getChannellist();
    this.getsystemstatus();
  }

  getChannellist(){
    let channelbody={
       "deviceId":this.deviceId
    }
    this.sharedservice.getChannellist(channelbody).subscribe((response:any)=>{
      let allChannels = response.data
      this.Channellist=allChannels;
      this.channelfirstName = this.Channellist.length > 0 ? this.Channellist[0] : null;

      if(this.Channellist.length>0){
        this.channelfirstName=this.Channellist[0]
        this.selectedChannel(this.channelfirstName)
      }
      else{
        console.log("No channel");
        this.Channellist=[]
        this.channelfirstName= null
      }
    })
  }
  selectedChannel(element:any){
    console.log(element);
    this.selectedChannelId = element.id
    this.channelNamefirst=element.channelName
    this.getalarmZone();
    this.getAlarmList(this.selectedChannelId);
  
     this.channelNamefirst=element.channelName
     this.getsystemstatus();
  }
  onSmokeSensorSelect(sensor: { id: number; name: string }) {
    this.selectedSmokeSensor = sensor;
  console.log(sensor)
    let payload = { id: sensor.id };
    console.log("Smoke Sensor Selected:", payload);
  
    this.sensorService.getSmokeSensorAlarms(payload).subscribe((response: any) => {
      this.Alarmlist = response.data;
      this.dataSource.data = response.data; 
      console.log("Smoke Sensor Alarms:", response.data);
    });
  }
  onHumiditySensorSelect(sensor: { id: number; name: string }) {
    this.selectedHumiditySensor = sensor;
  
    let payload = { id: sensor.id };
    console.log("Humidity Sensor Selected:", payload);
  
    this.sensorService.getHumiditySensorAlarms(payload).subscribe((response: any) => {
      this.Alarmlist = response.data;
      this.dataSource.data = response.data;  
      console.log("Humidity Sensor Alarms:", response.data);
    });
  }
  getsystemstatus(){
    
    let payload ={
      channelId: this.selectedChannelId,
    }
    console.log(this.selectedChannelId);
    
    if(this.selectedChannelId!=undefined && this.selectedChannelId!=''){
      console.log("Inside If ");
      
      this.alarmservice.getSystemStatus(payload).subscribe((response:any)=>{
        console.log("System Status",response);
       this.systemStatus = response.data.systemstatus
      this.fibreStatus = response.data.faultStatus
       this.AlarmStatus = 
       (response.data.fibreAlarmStatus === true || response.data.fiberBrokeStatus === true);
       console.log(this.AlarmStatus);
      })
    }
    else{
      this.systemStatus = false
      this.fibreStatus = false
       this.AlarmStatus =  false
    }
 console.log("Not Undefined");
  }


userID:any
mutedDevices:{[key:string]:boolean}={}
onControlPanelClick(action:string){
  console.log(action);
  
  this.userID = this.sharedservice.getUserId()
  if(action ==='Reset'){
    const dialogRef = this.dialog.open(ResetallComponent,{
      width:'30%',
        height:'30%',
      data:{
        action:"Reset",
        dtsId:this.dtsID,
        userId: this.userID
      }
    })
    dialogRef.afterClosed().subscribe(result=>{
      console.log(result);
      this.refreshAlarmData();
    })
  }
  else if (action.trim() ==='Mute'){
    let payload = {
      action:'Mute',
      deviceId:this.dtsID,
      userId: this.userID
    }
    console.log(payload);
    
    this.sharedservice.getresetAll(payload).subscribe((response:any)=>{
      console.log(response);
      if(response.success ===true){
        console.log("Muted");
        this.mutedDevices[this.dtsID]=true
        console.log(this.mutedDevices);
        this.refreshAlarmData(); 
      }
      
    })
  }

}
  // async getSocketData(){
  //   this.socket = await  this.socketservice.socketConnect();
  //   console.log("Socket Connection establisheddd");
    
  //   this.socket.emit('systemstate')
  //   this.socket.on('systemstate',(data:any)=>{
  //     console.log(data);
      
  //     this.getsystemstatus();
  //   })
  //   this.socket.on('alarmTriggered',(data:any)=>{
  //     console.log(data);
  //     this.getAlarmList(this.selectedChannelId)
  //     this.getalarmZone();
  //   })
    
    
  // }
  async getSocketData(){
  this.socket = await this.socketservice.socketConnect();
  console.log("Socket Connection established");

  this.socket.emit('systemstate');

  this.socket.on('systemstate', (data:any) => {
    console.log(data);

    if (this.selectedDeviceType === 'DTS') {
      this.getsystemstatus();
    }
  });

  this.socket.on('alarmTriggered', (data:any) => {
    console.log(data);

    if (this.selectedDeviceType === 'DTS') {
      this.getAlarmList(this.selectedChannelId);
      this.getalarmZone();
    }

    if (this.selectedDeviceType === 'Smoke Sensor' && this.selectedSmokeSensor) {
      this.sensorService.getSmokeSensorAlarms({ id: this.selectedSmokeSensor.id })
        .subscribe((response:any)=>{
          this.Alarmlist = response.data;
          this.dataSource.data = response.data;
        });
    }

    if (this.selectedDeviceType === 'Humidity Sensor' && this.selectedHumiditySensor) {
      this.sensorService.getHumiditySensorAlarms({ id: this.selectedHumiditySensor.id })
        .subscribe((response:any)=>{
          this.Alarmlist = response.data;
          this.dataSource.data = response.data;
        });
    }
  });
}

  refreshAlarmData(){
    console.log("Refresh Function");
    
    this.getalarmcount();
   
    this.getalarmZone();
    this.systemStatus();
  }

  getalarmZone(){
    let payload={
      "channelId": this.selectedChannelId
    }
    
    this.alarmservice.getalarmzone(payload).subscribe((response:any)=>{
      this.zoneDetails= response.data
  
      console.log(this.zoneDetails,"zonedetails");
    })
  }

  getresetedalarmlist(channelid:any){
let payload ={}
  }

  channelSelected:any
  getAlarmList(channelid:any){
    let payload={
      "channelId": channelid
    }
    this.alarmservice.getAlarmlist(payload).subscribe((response:any)=>{
      this.Alarmlist = response.data
      console.log(response.data);
      response.data.map((element:any)=>
        {
          element.alarmStatus=='Escalate'? 
          console.log(element.TaskAssignedToId,this.loggedInUserId):console.log("Not Escalated");
      })
      this.dataSource.data = response.data
      console.log("After Acknowledged");
      this.getalarmcount();
    })
  }




disableResetBtn = false
userId:any
  actionperformance(element:any, action:string){
 
       if(action==='Reset'){
        this.openDialog(element,action);
       }
       if(action ==='Acknowledge' && !element.disableAcknowledgeBtn){
       
       }
       if(action ==='Unacknowledge'){
       
       }
       if(action ==='Escalate'){
        this.userId=this.sharedservice.getUserId()
        console.log(this.userId);
        if(this.userId){
          !element.disableEscalateBtn
        }
        
       }
       const dialogRef =this.dialog.open(ActiondialogComponent,{
        data:{
          Element:element,
          Action: action,
          device: this.mapDeviceType(this.selectedDeviceType),
          actionTakenBy:this.sharedservice.getUserId()
        }
       })
       dialogRef.afterClosed().subscribe((updatedData:any)=>{
        if(updatedData){
          console.log("Updated Data",updatedData.btnescalted);
          element.comment = updatedData.addedcomment
          element.zone = updatedData.zone
          element.personRole = updatedData.actionassigned
          element.btnescalted = updatedData.btnescalted
          if(Array.isArray(updatedData.actionnames)){
            element.ActionTakenBy = updatedData.actionnames.join(',');
          }
          else
          {
            element.ActionTakenBy = updatedData.actionnames
          }
         
        }
        if (this.selectedDeviceType === 'DTS') {
          this.getAlarmList(this.selectedChannelId);
        } else if (this.selectedDeviceType === 'Smoke Sensor' && this.selectedSmokeSensor) {
          this.sensorService.getSmokeSensorAlarms({ id: this.selectedSmokeSensor.id })
            .subscribe((response: any) => {
              this.Alarmlist = response.data;
              this.dataSource.data = response.data;
            });
        } else if (this.selectedDeviceType === 'Humidity Sensor' && this.selectedHumiditySensor) {
          this.sensorService.getHumiditySensorAlarms({ id: this.selectedHumiditySensor.id })
            .subscribe((response: any) => {
              this.Alarmlist = response.data;
              this.dataSource.data = response.data;
            });
        }        this.getalarmcount();
       })
  }
  private mapDeviceType(deviceType: string | null): string {
    switch (deviceType) {
      case 'DTS':
        return 'dts';
      case 'Smoke Sensor':
        return 'smoke';
      case 'Humidity Sensor':
        return 'humidity';
      default:
        return 'unknown';
    }
  }
  getAlarmlist(){
    let payload={
      "deviceId":this.deviceId
    }
    console.log(payload);
    
    this.alarmservice.getAlarmlist(payload).subscribe((response:any)=>{
      console.log("Alarm List response",response.data);
      
      this.Alarmlist = response.data.filter((alarm:any)=>alarm.id==this.channelId);
      console.log("Filtered Alarm List",this.Alarmlist);
      
      this.dataSource.data = response.data
    })
  }


  getalarmcount(){
    
    // this.dashboardservice.getDTSDetails().subscribe((response:any)=>{
    //   this.alarmcount = response.data.alarmStatusCount.Pending
    // })
 
  }

  openDialog(element:any,action:string){
     const dialogRef =this.dialog.open(ActiondialogComponent,{
      data:{
        Element:element,
        Action: action,
      },
      disableClose:true
     });
     dialogRef.afterClosed().subscribe((updatedData: any) => {
      this.getalarmcount();
  });
  }

}


export interface DTS{
    port :string;
    createdAt:string;
    id: any;
    dtsName: string;
    channelCount: number;
    totalZoneCount: number;
    status: string;
    imageUrl: string | null;
    connectionType: string;
    ipAddress: string;
    slaveId: number | null;
    com: string | null;
}
export interface Channel{
  channelName:any,
  id:any
}

export interface Alarm{
id:any,
alarmType:any,
alarmStatus:any,
alarmValue:any,
personResponsible:any,
personRole:any
comment:any,
zoneName:string,
disableEscalateBtn?:boolean,
alarmPosition:any
}

export interface zone{
  "zoneName": any,
  "maxTempEnable": boolean,
  "maxTempValue": number,
  "minTempEnable": boolean,
  "minTempValue": any,
  "tempRateEnable": boolean,
  "tempRateValue": number,
  "deviationAlarmEnable": boolean,
  "deviationAlarmValue": number,
  "zoneStart":number,
  "zoneStop":number,
  "ZoneAlarmInfos":ZoneAlarmInfos[]
}
export interface ZoneAlarmInfos{
  "id":number,
  "maxTemperatureAlarmTriggered":boolean
  "maxTemperatureAlarmValue":number,
  "minTemperatureAlarmTriggered":boolean
  "minTemperatureAlarmValue": number,
  "rateAlarmTriggered": boolean,
  "rateAlarmValue": number,
  "preAlarmTriggered": boolean,
  "preAlarmValue": number,
  "deviationAlarmTriggered": boolean,
  "deviationAlarmValue": number
}