import { Component, EventEmitter, Output, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { AddCameraComponent } from '../add-camera/add-camera.component';
import { MatDrawer } from '@angular/material/sidenav';
import { EditSensorComponent } from 'src/app/Sensors/sensor/edit-sensor/edit-sensor.component';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-cameraconfig',
  templateUrl: './cameraconfig.component.html',
  styleUrls: ['./cameraconfig.component.scss']
})
export class CameraconfigComponent {
  @Output() saveClicked = new EventEmitter<any>();

  currentTab: string = 'Camera';
  SensorChecked:boolean=true; 
  hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Sensor"
  dataSource: any;
  displayedColumns: string[] = ['name', 'ip', 'port', 'action' ];
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;


  constructor(public dialog:MatDialog,
    private socketService:SocketService,
    private sensorservice:SensorService){}

  ngOnInit(){
    this.getcameralist();
        this.getLiveStream();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }  

  addsensorDialog(updateType:any,i:any) {
    const dialogRef = this.dialog.open(AddCameraComponent, {
      width: '60%',  
      height: '80%', 
      data:{
        type:updateType
      },
      disableClose: true 
    });
  
    dialogRef.afterClosed().subscribe(result => {
      console.log(result);
    });
  
    dialogRef.componentInstance.saveClicked.subscribe(() => {
      this.getcameralist();
    });
  }
  

  isDrawerOpened: boolean = false;
  isDrawerOpen():boolean{
    return this.isDrawerOpened
  }
  toggleDrawer():void{
    this.isDrawerOpened = !this.isDrawerOpened
  }

  openDrawer():void{
this.isDrawerOpened=true
  }
  closeDrawer(){
    this.isDrawerOpened = false;
  }

  getcameralist(){
 this.sensorservice.getallcameralist().subscribe((response:any)=>{
  console.log(response.data);
  this.dataSource= response.data
  console.log(response.data);
  
 })
  }

  editsensordialog(updateType: any,i:any){
  
    const updateDialogRef = this.dialog.open(AddCameraComponent, {
      width:'60%',
      height:'80%',
    data:{
      type:updateType,
      editData: updateType == 'edit' ? this.setEditData(i) : null
    },
      disableClose: false

    })
    updateDialogRef.componentInstance.saveClicked.subscribe((updatedData:any) => {
      this.updateSensorlist(updatedData);
    });   
  }

  setEditData(i: any) {
    let data = {
      id: i.id,
      name: i.name,
      ip: i.ip,
      port: i.port,
      type: i.type,
      username: i.username,
      password: i.password, 
      isDeleted: i.isDeleted,
      channelCount: i.channelCount,
      streamType: i.streamType,
     
      Cameras: i.Cameras?.map((camera: any) => ({
        id: camera.id,
        name: camera.name,
        isOnline: camera.isOnline,
        isDeleted: camera.isDeleted,
        connectionType: camera.connectionType,
        roomId: camera.roomId,
        ptz: camera.ptz,
        zoom: camera.zoom,
        channel: camera.channel,
        rtsplink: camera.rtsplink,
        preset: camera.preset,
     
        nvrId: camera.nvrId
      }))
    };
    return data;
  }
  

  sensor:any
updateSensorlist(updatedData:any){
console.log(updatedData);
if (this.sensor) {
  this.sensor.name = updatedData.name;
  this.sensor.ip = updatedData.ip;
  this.sensor.port = updatedData.port;
}
this.getcameralist();
}

  onDeleteClick(i:any){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete this Camera/NVR?',
        heading:'Delete Camera/NVR'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
        this.onDelete(i);
        this.getcameralist();
      }
    });
  }

  onDelete(element:any){
    this.sensorservice.getdeletecamera({ id: element.id }).subscribe((response:any)=>{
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
        this.getcameralist()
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
