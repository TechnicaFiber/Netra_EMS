import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SmokedialogComponent } from '../smokedialog/smokedialog.component';
import { SensorService } from 'src/app/Service/sensor.service';
import { EditSensorComponent } from '../edit-sensor/edit-sensor.component';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';
export interface sensorData{
  id: number;
  name: string;
  ipAddress: string;
  port: number;
  startingAddress: number;
  slaveId: number;
  totalloopcard: number;
  MainsStatus: string;
  BatteryStatus: string;
  ChargerStatus: string;
  NAC1Status: string;
  NAC2Status: string;
  sensors: Sensor[];
}
interface Sensor {
  id: number;
  name: string;
  deviceId: number;
  status: string;
  roomId: number;
  loopCardId: number;
}
@Component({
  selector: 'app-smokesensor',
  templateUrl: './smokesensor.component.html',
  styleUrls: ['./smokesensor.component.scss']
})
export class SmokesensorComponent implements OnInit {
  currentTab: string = 'Smoke Sensor';
  SensorChecked:boolean=true; hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Sensor"
  dataSource: any;
  displayedColumns: string[] = ['name', 'ip', 'port', 'action'];
  tableData!:sensorData[] 

  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor(public dialog:MatDialog, private readonly socketService:SocketService,
  private sensorservice:SensorService){}

ngOnInit(){
  this.getsmokesensorlist();
}
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
getsmokesensorlist(){
  this.sensorservice.getsmokesensorlist().subscribe((response:any)=>{
    console.log(response.data);
    this.dataSource = response.data;
    this.tableData=response.data;
   })
}

addsensorDialog(updateType:any,i:any){
console.log(i)

  const dialogRef = this.dialog.open(SmokedialogComponent, {
    maxHeight:'750px',
  data:{
  type:updateType,
  editData: updateType == 'edit' ? this.setEditData(i) : null
  
  },
    disableClose: true

  })
  dialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.getsmokesensorlist();
});
}
setEditData(i: any) {
  console.log(i)
  let data ={
    id:i.id,
    name: i.name,
    ipAddress:i.ipAddress,
    port:i.port,
    slaveId:i.slaveId,
    totalloopcard:i.totalloopcard,
    sensor:i.sensors,
    vendorId:i.vendorId
  }
  return data;
}




sensor:any
updateSensorlist(updatedData:any){
if (this.sensor) {
  this.sensor.name = updatedData.name;
  this.sensor.ip = updatedData.ip;
  this.sensor.port = updatedData.port;
}
this.getsmokesensorlist();
}

onDeleteClick(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this sensor?',
      heading:'Delete Sensor'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.getsmokesensorlist();
    }
  });
}
onDelete(element:any){
this.sensorservice.getdeletesmokesensorlist({ id: element.id }).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
})
}

setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessstatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
    this.getsmokesensorlist()
    this.delay();
  }
  else {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
  }
}
async delay() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}
openCameraLive(sensor:any){
  if (this.isPopupOpen) {
    return; 
  }
  this.isPopupOpen = true; 

  console.log("open")
this.selectedcameraid=typeof sensor === 'number' ? sensor : sensor?.sensorData?.id;

const dialogRef = this.dialog.open(RoomviewComponent, {

data:{
cameraId:this.selectedcameraid
},

disableClose: true
});
dialogRef.afterClosed().subscribe(() => {
this.isPopupOpen = false;
});
}

async getLiveStream() {
console.log("socket-livestream");

this.socket = await this.socketService.socketConnect();

this.socket.on('latestalarmCameraPopup', (data: any) => {
  console.log("latestalarmCameraPopup:", data);
this.openCameraLive(data);
 
});


}



}
