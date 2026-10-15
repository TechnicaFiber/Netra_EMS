import { Component, EventEmitter, Output } from '@angular/core';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { AddpanelconfigComponent } from '../addpanelconfig/addpanelconfig.component';
import { VendorConfigurationService } from 'src/app/Service/vendor-configuration.service';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { UpdateCameraMappingComponent } from '../update-camera-mapping/update-camera-mapping.component';
import { CameraService } from 'src/app/Service/camera.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-camera-device-mapping',
  templateUrl: './camera-device-mapping.component.html',
  styleUrls: ['./camera-device-mapping.component.scss']
})
export class CameraDeviceMappingComponent {
  @Output() saveClicked = new EventEmitter<any>();
  
  currentTab: string = 'Device Configuration';
  SensorChecked:boolean=true;
displayedColumns: string[] = [
  'deviceType',
  'deviceName',
  'channel',
  'channelLength',

  'camera',
  'preset',
  'action'
];
sidebarOpen: boolean = true;
socket:any
selectedcameraid: any;
isPopupOpen = false;
  dataSource = new MatTableDataSource<any>();

  constructor(public dialog:MatDialog,
    private cameraService:CameraService,
    private readonly socketService:SocketService
  ){

  }
  ngOnInit(): void {
    this.getDeviceCameraList();
        this.getLiveStream();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  getDeviceCameraList() {
    this.cameraService.listCameraMapping().subscribe((response: any) => {
      if (response?.data) {
        this.dataSource.data = response.data.map((item: any) => ({
          id: item.id,
          deviceType: item.DeviceType?.name || 'N/A',
          deviceName: item.Dt?.dtsName || item.HumiditySensor?.name || item.SmokeSensor?.name || 'N/A',
          channel: item.Channel?.channelName || 'N/A',
          fromLength: item.fromLength,
          toLength: item.toLength,
          camera: item.Camera?.name || 'N/A',
 preset: item.CameraPreset?.presetName || 'N/A',
           originalData: item // in case you want full data on edit/delete
        }));
      }
    });
  }
  

  addCameraDevice(i:any,mode:any){
    const dialogRef = this.dialog.open(UpdateCameraMappingComponent,{
        data:{type:mode},
        height:'auto',
        width:'30%'
    } )
    dialogRef.afterClosed().subscribe((result: any)=>{
      console.log(result);
    })
    dialogRef.componentInstance.saveClicked.subscribe((result: any) => {
      this.getDeviceCameraList();
    });
  }
  editCameraDevice(i:any,mode:string){
    console.log(i)
    const dialogRef = this.dialog.open(UpdateCameraMappingComponent,{
      data:{ type:mode,editData:i},
       height:'auto',
        width:'30%'
    })
    dialogRef.afterClosed().subscribe((result: any)=>{
      console.log(result);
    })
    dialogRef.componentInstance.saveClicked.subscribe((result: any) => {
     this.getDeviceCameraList () ;
     });
  }

onDeleteClick(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the Device details?',
      heading:'Delete Device Mapping'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe((response: any) => {
    if (response) {
      this.onDelete(i);
      this.getDeviceCameraList();
    }
  });
}
onDelete(element:any){
this.cameraService.deleteCameraMapping({ id: element.id }).subscribe((response:any)=>{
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

this.socket.on('latestlatestalarmCameraPopup', (data: any) => {
  console.log("latestlatestalarmCameraPopup:", data);
this.openCameraLive(data);
 
});


}



}
