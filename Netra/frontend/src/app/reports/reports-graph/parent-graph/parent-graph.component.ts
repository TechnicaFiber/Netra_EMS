import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-parent-graph',
  templateUrl: './parent-graph.component.html',
  styleUrls: ['./parent-graph.component.scss']
})
export class ParentGraphComponent {
  reportChecked=true
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor( private readonly socketService:SocketService,
  public dialog:MatDialog,
){}
  ngOnInit(){
    console.log("ccc",this.reportChecked);
       this.getLiveStream()

    
  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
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
