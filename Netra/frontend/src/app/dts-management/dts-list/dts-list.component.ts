import { Component, OnInit } from '@angular/core';
import { AddDtsComponent } from '../add-dts/add-dts.component';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { MatDrawer } from '@angular/material/sidenav';
import { AddChannelComponent } from '../add-channel/add-channel.component';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { SharedService } from 'src/app/Service/shared.service';
import { filterData } from 'src/app/Shared/shared/drop-down-contents/drop-down-contents.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
export interface dtsListData {
  id: number,
 dtsName: string,
  channelCount: number,
  totalZoneCount: number,
status: boolean,
imageUrl: string,
 connectionType: string,
ipAddress: string,
port: number,
slaveId: number,
  com: string,
  width:number,
  version:string
}
interface SelectedName {
  content: string;
  checked: boolean;
}
@Component({
  selector: 'app-dts-list',
  templateUrl: './dts-list.component.html',
  styleUrls: ['./dts-list.component.scss']
})
export class DtsListComponent implements OnInit {
  currentTab: string = 'DTS Management/DTS';
  pagename:string="dtsList"
  drawer!: MatDrawer;
  tableData!:dtsListData[] 
  isDropdownOpen: boolean = false;
  searchTerm: string = '';
  isLoading: boolean = true;
  hasData: boolean =false;
  dataSource:any;
  enableComponents: boolean = false;
  dtsNameList: filterData[] = [];
  roleId:any;
  dtsNames: string[] = [];
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

  constructor(private  readonly dialog:MatDialog,
    private readonly dtsService:DtsManagementService,
    private readonly sharedService:SharedService,
    private readonly socketService:SocketService,
)
    {
      this.getRoleid();
    }
  ngOnInit(): void {
    this.onGetDtsLst();
        this.getLiveStream();

  }
  displayedColumns: string[] = ['dtsName','noOfChannel','noOfZones','status','action' ];
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
getRoleid(){
 this.roleId= this.sharedService.getroleId();
}
  onGetDtsLst(){
    this.dtsService.GetData().subscribe((response: any) => {
      this.isLoading = false;
      if(response.data.length>0){
        this.hasData = true;
      }
      else{
        this.hasData=false;
      }
      this.tableData=response.data;
      this.dataSource = new MatTableDataSource(this.tableData);
    });
  }

  getImageForStatus(status: boolean): string {
    if (status === true) {
      return  '/assets/erroricon.svg';
  } else {
      return '/assets/activeicon.svg'; 
  }
}
getColorForStatus(status: string): string {
  const statusColors: Record<string, string> = {
    'Active': '#1DC70E',
    'Alarm': '#FF4264',
    'Disabled': '#D9D9D9',
  };
  return statusColors[status] || '#fff';
}

updateDts(updateType:any,i:any){
  const updateDialogRef = this.dialog.open(AddDtsComponent, {
    width:'35%',
    height:'auto',
  data:{
  type:updateType,
  editData: updateType == 'edit' ? this.setEditData(i) : null

  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.onGetDtsLst();
  });
}
setEditData(i: any) {
  let data = {
    id: i.id,
 dtsName: i.dtsName,
  channelCount: i.channelCount,
  totalZoneCount: i.totalZoneCount,
status: i.status,
imageUrl: i.imageUrl,
 connectionType: i.connectionType,
ipAddress: i.ipAddress,
port: i.port,
slaveId: i.slaveId,
  com: i.com,
  width:i.width,
  version:i.version
  }
  return data;
}

onDeleteClick(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the DTS?',
      heading:'Delete DTS'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.onGetDtsLst();
    }
  });
}
onDelete(element:any){
this.dtsService.deleteDts({ id: element.id }).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
})
}
setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessmessageComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
    this.delay();
    this.onGetDtsLst();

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
  await new Promise(resolve => setTimeout(resolve, 2000));
  this.dialog.closeAll();
}
addChannel(updateType:any,i:any){
  const updateDialogRef = this.dialog.open(AddChannelComponent, {
    width:'30%',
    height:'auto',
  data:{
 deviceId:i.id,
 type:updateType
  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.onGetDtsLst();
  });
}
setFilterPayload(list: filterData[]) {
  if (list && !list.every((x) => !x.checked)) {
    let selectedItems = list.filter((x) => x.checked).map((y) => y.content);
    if (selectedItems.includes('All')) {
      return list.slice(1, list.length).map((y) => y.content);
    } else {
      return selectedItems;
    }
  }
  return null;
}
toggleComponents() {
  this.enableComponents = !this.enableComponents;
  this.filter();

}
filterPayload={
  dtsNames:{}
}
filter() {
  this.dtsNameList = [];
 
  if (this.tableData) {
    this.tableData.forEach((item: any) => {
      this.dtsNameList.push({ content: item.dtsName, checked: true });
    });
    this.dtsNameList.unshift({ content: 'All', checked: true });
  }
  this.dtsService.filterClearClicked.emit();

}

onApplyClick(): void {
  let selectedDts = this.setFilterPayload(this.dtsNameList);
  if (selectedDts) {
    this.filterPayload.dtsNames= selectedDts;
  }
 this.dtsService.dtsFilter(this.filterPayload).subscribe((response:any)=>{
  this.dataSource = new MatTableDataSource(response.data);
    })
  }
clear(): void {
  this.setClearValue(this.dtsNameList);
  this.dtsService.filterClearClicked.emit();
  this.filterPayload.dtsNames = {};
  this.onGetDtsLst()
}
setClearValue(list: filterData[]) {
  list.forEach((element) => {
    element.checked = element.content == 'All' ? true : false;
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
}