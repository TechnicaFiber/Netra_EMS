import {  ChangeDetectorRef, Component, OnInit,ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { SharedService } from 'src/app/Service/shared.service';
import { MatDialog} from '@angular/material/dialog';
import { ResetallComponent } from '../resetall/resetall.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { Router } from '@angular/router';
import { ActiondialogComponent } from '../../dts-profile/actiondialog/actiondialog.component';
import { Element } from 'chart.js';
import { SocketService } from 'src/app/Service/socket.service';

interface DtsItem {
  id: number;
  name: string;
  status: string;
  channelName: string;
  zoneName: string;
  alarmPosition: number;
  alarmType: string;
  alarmValue: number;
  actionTakenBy: string;
  comments: string;
  endTime: string;
  alarmTime: string;
  alarmId: number;
  description: string;
  alarmCleared:boolean

}
@Component({
  selector: 'app-dtslist',
  templateUrl: './dtslist.component.html',
  styleUrls: ['./dtslist.component.scss']
})


export class DtslistComponent  implements OnInit{
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  dataSource = new MatTableDataSource<any>();
  roleId:any;
  dtsID:any
  userID:any
  socket:any

  muted:boolean = false
  mutedDevices:{[key:string]:boolean}={}
  resetDevices:{[key:string]:boolean}={}
  displayedColumns: string[] = [
    'name', 'channelName', 'zoneName','channelDirection', 'alarmId', 'alarmType', 
    'alarmValue', 'alarmPosition', 'alarmTime','endTime', 'actionTakenBy', 
    'status', 'comments', 'action'
  ];
  panelOpenState = true; 
  constructor(private dtsDashboardService:DashboardService,
    private readonly socketService:SocketService, private readonly sharedservice:SharedService,
    public readonly dialog: MatDialog,private cdr:ChangeDetectorRef,private router:Router) {
 
    this.getRoleid();

  }
  ngOnInit(): void {
    this.onGetDtsList();
    this.getSocketData();
    this.getSocketAlarmData();
  }
  getRoleid(){
    this.roleId= this.sharedservice.getroleId();
   }
   onGetDtsList() {
    this.dtsDashboardService.getDtsAlarmList().subscribe((response: any) => {
      console.log(response)
      const alarmValue = response?.data?.data?.alarmValue;
      if (response.success && alarmValue) {
        const dtsAlarms = (alarmValue.dtsAlarm || []).map((alarm: any)  => ({
           device: 'dts',
          alarmId: alarm.id,
          name: alarm.dtsName,
          alarmType: this.capitalizeFirst(alarm.alarmType),     
               alarmValue: alarm.alarmValue  ? Number(alarm.alarmValue.toFixed(2)) : alarm.alarmValue,
          status: alarm.alarmStatus,
          actionTakenBy: alarm.actionTakenBy,
          comments: alarm.comment,
          alarmTime: alarm.alarmTime,
          channelName:alarm.channelName,
          zoneName:alarm.zoneName,
          alarmPosition: alarm.alarmPosition ||' '   ,
          endTime:alarm.endTime,
          isDisabled:alarm.isDisabled,  
          channelDirection:alarm.channelDirection||'N/A'


        }));

        const smokeAlarms = (alarmValue.smokeAlarm || []).map((alarm: any) => ({
          device: 'smoke',

          alarmId: alarm.id,
          name: alarm.smokeSensor,
          channelName: 'N/A',       
          zoneName: 'N/A',         
          alarmType: this.capitalizeFirst(alarm.alarmType),
                    alarmValue: 'N/A',
          alarmPosition: '',    
          status: alarm.alarmStatus,
          actionTakenBy: alarm.actionTakenBy ||'N/A',
          comments: alarm.comment,
          alarmTime: alarm.alarmTime,
          alarmStatus:'N/A',
          endTime:alarm.endTime,
          isDisabled:alarm.isDisabled,
          channelDirection:alarm.channelDirection||'N/A'

        }));

        const humidityAlarms = (alarmValue.humidityAlarm || []).map((alarm: any) => ({
          device: 'humidity',

          alarmId: alarm.id,
  name: alarm.huditySensor,
  channelName: 'N/A',       
  zoneName: 'N/A',         
  alarmType: this.capitalizeFirst(alarm.alarmType),
    alarmValue: alarm.alarmValue  ? Number(alarm.alarmValue.toFixed(2)) : alarm.alarmValue,
  alarmPosition: 'N/A',   
  status: alarm.alarmStatus,
  actionTakenBy: alarm.actionTakenBy ||'N/A',
  comments: alarm.comment,
  alarmTime:alarm.alarmTime || 'N/A',
  alarmStatus:'N/A',
  endTime:alarm.endTime,
  isDisabled:alarm.isDisabled,
  channelDirection:alarm.channelDirection||'N/A'


        }));
        const allAlarms = [...dtsAlarms, ...smokeAlarms, ...humidityAlarms];
        this.dataSource = new MatTableDataSource(allAlarms);
        this.dataSource.paginator = this.paginator;
      }
    });
  }
  capitalizeFirst(value: any): any {
    if (typeof value === 'string' && value.length > 0) {
      return value.charAt(0).toUpperCase() + value.slice(1);
    }
    return value; 
  }
profileClick(data:any){
  
  const dtsID= data.id
  localStorage.setItem('dtsID', dtsID.toString());
  this.sharedservice.setDtsIDViewProfile(dtsID);
  console.log(data.id);
  this.router.navigate(['/dashboard/profile'])
}

onControlPanelClick(data:any,action:string){
this.dtsID = data.id
this.userID = this.sharedservice.getUserId();
console.log(data)


if(action==='Cleared'){
  const dialogRef=this.dialog.open(ActiondialogComponent,{
    data:{
      Action: action,
      alarmId: data.alarmId,
      Element:data,
      endTime:new Date().toISOString(),
      device:data.device
    }
  });
  dialogRef.afterClosed().subscribe(result => {
    if (result) {
      this.onGetDtsList(); 
      this.getSocketData();
      this.getSocketAlarmData();
      this.sharedservice.notifyAlarmCleared(); 

    }
  });
}
else if(action==='Locate'){
  this.sharedservice.setLocateData(data);
}
}
onAcknowledgeClick(data:any,action:string){
console.log(data)
const dialogRef=this.dialog.open(ActiondialogComponent,{
  data:{
    Action: action,
    alarmId: data.alarmId,
    Element:data

  }
});
dialogRef.afterClosed().subscribe(result => {
  if (result) {
    this.onGetDtsList(); 
  }
});
}
async getSocketData() {
  console.log("socketfn");
  
  this.socket = await this.socketService.socketConnect();

 

  this.socket.on('livePageDashboard', (data: any) => {
    console.log("Live Page Dashboard Data:", data);
  
  });
}
async getSocketAlarmData() {
  console.log("socketfn");
  
  this.socket = await this.socketService.socketConnect();

  this.socket.emit('liveActiveAalrm');
  this.socket.on('liveActiveAalrm', (data: any) => {
this.onGetDtsList();
  });

 
}
getRowClass(row: any): string {
 const alarmType = row.alarmType?.toLowerCase().replace(/\s+/g, '');
  const isFibreBreak =
    alarmType?.includes('fibrebreak') ||
    alarmType?.includes('fiberbreak');


  const isCleared =
    row.status &&
    row.status.toLowerCase() === 'cleared';

  // Fibre Break + Cleared
  if (isFibreBreak && isCleared) {
    return 'cleared-fibre-break-row';
  }

  // Active Fibre Break
  if (isFibreBreak) {
    return 'fibre-break-row';
  }

  // Other Cleared Alarms
  if (isCleared) {
    return 'cleared-row';
  }

  // Active Alarms
  return 'active-row';
}
ngOnDestroy(){
  this.socket.emit('clearDashboardPage');
 }

}
