import { Component, EventEmitter, Inject, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { RoomtableService } from 'src/app/Service/roomtable.service';
import { RoomviewComponent } from '../roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-roomdialog',
  templateUrl: './roomdialog.component.html',
  styleUrls: ['./roomdialog.component.scss']
})
export class RoomdialogComponent implements OnInit {
  @Output() saveClicked = new EventEmitter<any>();
  @Input() roomData: any;
  isClose:boolean=false
  roomDetails:Roomdetails[]=[]
  tabledata:any
  private socket:any
  roomid: any;
  constructor(private roomtableservice:RoomtableService,
    public dialogRef: MatDialogRef<RoomdialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data:any,
    public dialog:MatDialog, private readonly socketservice:SocketService){
    
  }
  ngOnInit(): void {
    console.log(this.data)
    this.isClose=this.data.type == "dts"
    this.roomid=this.data.roomId.id || this.roomData.roomId.id;
    console.log('Room details received:', this.roomid);
    this.roomtablelist();
  }

  roomtablelist(){  
    this.roomtableservice.getroomtabledata({roomId:this.roomid}).subscribe((response:any)=>{
      console.log(response);
        this.roomDetails = response.data
        console.log(this.tabledata);
    })  
    this.getSocketData();
  }
  async getSocketData(){
    this.socket = await  this.socketservice.socketConnect();
    console.log("Socket Connection establisheddd");
    this.socket.on('liveRoomInfoData',(data:any)=>{
      console.log(data);
      this.roomtablelist();
    })
  }
  

  selectedcameraid:any
addcameraDailog(camera:camera){
 this.selectedcameraid = camera.id;
    console.log(this.selectedcameraid);
    
    const dialogRef = this.dialog.open(RoomviewComponent,{
      data:{cameraId:this.selectedcameraid}
    });
    dialogRef.afterClosed().subscribe(result=>{
      console.log(result);
    })
  }


  getCameraStatusClass(camera: any) {
    return {
      'status-fault': camera.status === 'fault',
      'status-active': camera.status !== 'fault'
    };
  }
  
    getBatteryStatusClass(status: string): string {
      switch (status) {
        case 'Battery Normal':
          return 'battery-normal';
        case 'Battery Fail':
          return 'battery-fail';
        case 'Battery Low':
          return 'battery-low';
        default:
          return '';
      }
    }
  
    getChargerStatusClass(status:string):string{
      switch (status) {
        case 'Charger Normal':
          return 'battery-normal';
        case 'Charger Fail':
          return 'battery-fail';
        default:
          return '';
      }
    }
  
    getMainsStatusClass(status: string): string {
      switch(status){
       case 'Mains Fail':
        return 'status-yellow';
        case 'Mains Normal':
          return 'status-green';
          default:
            return'';
      }
    }
    
    getNACStatusClass(status: string): string {
      if (status === 'NAC 1 Normal' || status === 'NAC 2 Normal') {
        return 'status-green';
      } else if (status === 'NAC 1 Open' || status === 'NAC 2 Open') {
        return 'status-yellow';
      } else if(status ==='NAC 1 Short'|| status==='NAC 2 Short') {
        return 'status-red';
      }else{
        return''
      }
    }
    gethumidityStatusClass(humiditysensor: any): string {
      
      if (!humiditysensor) {
        return '';
      }
    
      if (humiditysensor.humidityAlarm == 'Alarm' ||humiditysensor.temperatureAlarm =='Alarm') {
        return 'active-cell';
      } else if (humiditysensor.humidityAlarm === 'Fault') {
        return 'status-fault';
      } else if (humiditysensor.humidityAlarm === 'Normal') {
        return 'normal-cell';
      } else {
        return 'status-grey';
      }
    }
  
    getfirerakshakStatusClass(fireRakshak: firerakshakzone[]): string {
      if (!fireRakshak || fireRakshak.length === 0) {
        return '';
      }
      if (fireRakshak.some(fire => fire.status !== 'Normal')) {
        return 'active-cell';  
      }
      return 'normal-cell'; 
    }
  


}

export interface Roomdetails{
  room:room
  cameras:camera[]
  fireRakshak:firerakshak
  humiditySensors:humiditysensor[]
 
  smokePanels: SmokePanel[];
 
}
export interface SmokePanel {
  id: any;
  name: any;
  startingAddress: any;
  slaveId: any;
  totalloopcard: any;
  MainsStatus: any;
  BatteryStatus: any;
  ChargerStatus: any;
  NAC1Status: any;
  NAC2Status: any;
  isOnline: any;
  smokeSensors:smokesensorData[]
  status?:any
}

export interface smokesensorData{
  id: any,
  name: any,
  status: any,
  loop: any
}
  
  export interface camera{
    id:any;
    name: string;
    status:any;
    AverageTemp:any;
    MinTemp:any;
    MaxTemp:any;
    Type: any;
  }
  
  export interface firerakshak{
     zones:firerakshakzone[];
     fibreBreaks:fibrebreakfirerakshak[]
  }
  export interface fibrebreakfirerakshak{
  status:any,
  channelName:any,
  alarmPosition:any
  }
  export interface firerakshakzone{
      id: any,
      channelName:any,
      connectionType:any
      zoneName: string,
      maximumTemperature: any,
      maximumTemperatureThreshold:any
      rateValue: any,
      rateThreshold:any
      deviationValue: any,
      deviationThreshold:any
      status:any;
      minimumValue?:any,
      minimumThershold?:any,
      PreAlarmThreshold?:any
  }

  export interface humiditysensor{
    id:any,
    name:any,
    latestTemperature: any,
    latestHumidity: any,
    temperatureAlarm: any,
    humidityAlarm: any,
    humidityThreshold:any
    temperatureThreshold:any,
    status:any
  }

  export interface room{
    id:any,
   name:any,
   humiditySensorsCount: any,
   smokeSensorsCount: any,
   camerasCount: any
  }

