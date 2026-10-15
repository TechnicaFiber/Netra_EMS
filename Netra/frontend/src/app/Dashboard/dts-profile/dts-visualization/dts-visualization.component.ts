import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute } from '@angular/router';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-dts-visualization',
  templateUrl: './dts-visualization.component.html',
  styleUrls: ['./dts-visualization.component.scss'],
})
export class DtsVisualizationComponent implements OnInit{
  dtsprofileChecked=true;
  dtsName:string | undefined;
  currentTab: string = 'DTS Profile';
  selectedTabIndex:number =0;
  roleId:any
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;
  sidebarOpen: boolean = true;

  constructor(private route:ActivatedRoute, private readonly socketService:SocketService,
    private readonly sharedservice:SharedService,
    public dialog: MatDialog){
    this.roleId=this.sharedservice.getroleId();
    console.log("Role IDDDDD",this.roleId);
  }
  ngOnInit() {

    this.route.params.subscribe(params => {
      this.dtsName = params['dtsName'] || ''; 
      this.updateCurrentTab(0); 
          this.getLiveStream();

    })

    const state = window.history.state;
    if(state && state.tabIndex !== undefined){
      this.selectedTabIndex = state.tabIndex;
      this.updateCurrentTab(this.selectedTabIndex)
    }
    else{
      this.updateCurrentTab(0)
    }
  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  updateCurrentTab(selectedTabIndex: number) {
    const tabLabels = ['DTS Profile', 'Alarm Management','History Of Alarm'];
    this.currentTab = `Dashboard/${tabLabels[selectedTabIndex]}`;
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
