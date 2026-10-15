import { Component } from '@angular/core';
import { AddroomComponent } from '../addroom/addroom.component';
import { MatDialog } from '@angular/material/dialog';
import { RoomconfigService } from 'src/app/Service/roomconfig.service';
import { MatTableDataSource } from '@angular/material/table';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-roomlist',
  templateUrl: './roomlist.component.html',
  styleUrls: ['./roomlist.component.scss']
})
export class RoomlistComponent {
  currentTab: string = 'Room Configuration';
  SensorChecked:boolean=true; hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Sensor"
  displayedColumns: string[] = ['dtsName','noOfChannel','roomName','humidityCount','smokeSensorsCount','camerasCount','OFCAvailable','action' ];
  dataSource:any;
  tableData!:RoomlistData[] 

  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

  constructor(public dialog:MatDialog, private readonly socketService:SocketService,
    private roomconfigservice:RoomconfigService){}

  ngOnInit(){
    this.getroomlist();
        this.getLiveStream();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  addroomDialog(){
    
    const dialogRef = this.dialog.open(AddroomComponent,{
width:'800px',
    });
    dialogRef.afterClosed().subscribe(result=>{
      console.log(result);
    })
    dialogRef.componentInstance.saveClicked.subscribe((result) => {
     this.getroomlist();
    });
  }

  getroomlist(){
    this.roomconfigservice.getroomlist().subscribe((response:any)=>{
      this.isLoading = false;
      if(response.data.length>0){
        this.hasData = true;
      }
      console.log(response);
      
      this.tableData=response.data;
      this.dataSource = new MatTableDataSource(this.tableData);
    })
  }

  roominfo:any
  editroomdialog(i:RoomlistData){
    let payload = {
      id:i.id
    }
    this.roomconfigservice.getroominfoeditAPI(payload).subscribe((response:any)=>{
      console.log(response);
      this.roominfo= response;
      const dialogRef = this.dialog.open(AddroomComponent,{
        width:'800px',
        data:{isEdit: true, roomData: this.roominfo }
       });
       dialogRef.afterClosed().subscribe((result=>{
        console.log(result);
       }));
       dialogRef.componentInstance.saveClicked.subscribe((result=>{
        this.getroomlist();
       }))
    })
      
      
  }

  deleteroomdialog(i:RoomlistData){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete the Room details?',
        heading:'Delete Room'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
       this.roomconfigservice.getdeleteroominfo({id:i.id}).subscribe((response:any)=>{
        this.setResponseStatusMessage(response);
      this.getroomlist();
       })
      }
    });
   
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
      this.getroomlist();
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



export interface RoomlistData{
  id: number,
  buildingName: string,
  floorName: any,
  roomName: string,
  humiditySensorsCount: number,
  smokeSensorsCount: number,
  camerasCount: number,
  OFCAvailable: boolean
}
