import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SensorService } from 'src/app/Service/sensor.service';
import { AddsensortypeComponent } from '../addsensortype/addsensortype.component';
import { EditSensorComponent } from '../edit-sensor/edit-sensor.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';

@Component({
  selector: 'app-sensortype',
  templateUrl: './sensortype.component.html',
  styleUrls: ['./sensortype.component.scss']
})
export class SensortypeComponent {
  currentTab: string = 'Humidity Sensor';
  SensorChecked:boolean=true; hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Sensor"
  dataSource: any;
  displayedColumns: string[] = ['name', 'ip', 'port', 'temperatureThreshold', 'humidityThreshold', 'action'];
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor(public dialog:MatDialog,  private readonly socketService:SocketService,
  private sensorservice:SensorService){}

ngOnInit(){
  this.getsensorlist();
     this.getLiveStream()

}

onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}

getsensorlist(){
  this.sensorservice.gethumiditylist().subscribe((response:any)=>{
    console.log(response.data);
    this.dataSource= response.data
  })
  
}

addsensorDialog(sensorType: any,i:any){
  const dialogRef = this.dialog.open(AddsensortypeComponent,{
    width:'400px',
    data:{
      type:sensorType
    }
  });
  dialogRef.afterClosed().subscribe(result=>{
    console.log(result);
    
  })
  dialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.getsensorlist();
  });
}

editsensordialog(sensorType: any,i:any){
  let height = ''; 
  if (sensorType === 'edit') {
    height = '';
    const updateDialogRef = this.dialog.open(AddsensortypeComponent, {
      width:'',
      height:height,
    data:{
      type:sensorType,
      editData: sensorType == 'edit' ? this.setEditData(i) : null
    },
      disableClose: false

    })
    updateDialogRef.componentInstance.saveClicked.subscribe((updatedData:any) => {
      this.updateSensorlist(updatedData);
    }); 
  }
    
}

setEditData(i:any){
  let data ={
    id:i.id,
    name: i.name,
    ip:i.ip,
    port:i.port,
    temperatureThreshold:i.temperatureThreshold,
    humidityThreshold:i.humidityThreshold,
    temperatureCompare:i.temperatureCompare,
    humidityCompare:i.humidityCompare
  }
  return data;
}

sensor:any
updateSensorlist(updatedData:any){
console.log(updatedData);
if (this.sensor) {
  this.sensor.name = updatedData.name;
  this.sensor.ip = updatedData.ip;
  this.sensor.port = updatedData.port;
  this.sensor.temperatureThreshold = updatedData.temperatureThreshold;
  this.sensor.humidityThreshold = updatedData.humidityThreshold;
  this.sensor.temperatureCompare = updatedData.temperatureCompare;
  this.sensor.humidityCompare = updatedData.humidityCompare;
}
this.getsensorlist();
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
      this.getsensorlist();
    }
  });
}
onDelete(element:any){
this.sensorservice.getdeletehumiditylist({ id: element.id }).subscribe((response:any)=>{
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
    this.getsensorlist()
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




