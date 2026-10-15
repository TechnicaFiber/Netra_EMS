import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { AddpanelconfigComponent } from '../addpanelconfig/addpanelconfig.component';
import { MatTableDataSource } from '@angular/material/table';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { VendorConfigurationService } from 'src/app/Service/vendor-configuration.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';

@Component({
  selector: 'app-panelconfig',
  templateUrl: './panelconfig.component.html',
  styleUrls: ['./panelconfig.component.scss']
})
export class PanelconfigComponent implements OnInit{
  @Output() saveClicked = new EventEmitter<any>();
  sidebarOpen: boolean = true;
  currentTab: string = 'Vendors';
  SensorChecked:boolean=true;
  displayedColumns: string[] = ['vendorname','modelnum','action' ];
  dataSource = new MatTableDataSource<any>();
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

  constructor(public dialog:MatDialog,
    private vendorService:VendorConfigurationService,
    private readonly socketService:SocketService,

  ){

  }
  ngOnInit(): void {
    this.getVendorList();
        this.getLiveStream();

  }
  
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  getVendorList() {
 this.vendorService.listVendor().subscribe((response:any)=>{
  console.log(response)
  this.dataSource=response.data
 })
  }

  addpanelconfigDialog(i:any,mode:any){
    const dialogRef = this.dialog.open(AddpanelconfigComponent,{
        data:{type:mode},
        width:'20%'
    } )
    dialogRef.afterClosed().subscribe(result=>{
      console.log(result);
    })
    dialogRef.componentInstance.saveClicked.subscribe((result) => {
      this.getVendorList();
    });
  }
  editroomdialog(i:any,mode:string){
    console.log(i)
    const dialogRef = this.dialog.open(AddpanelconfigComponent,{
      data:{ type:mode,editData:i},
      width:'20%'

    })
    dialogRef.afterClosed().subscribe(result=>{
      console.log(result);
    })
    dialogRef.componentInstance.saveClicked.subscribe((result) => {
     this.getVendorList () ;
     });
  }

onDeleteClick(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the vendor details?',
      heading:'Delete Vendor '
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.getVendorList () ;
    }
  });
}
onDelete(element:any){
this.vendorService.deleteVendor({ id: element.id }).subscribe((response:any)=>{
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
    this.getVendorList();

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
