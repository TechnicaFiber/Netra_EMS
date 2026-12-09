import { Component, OnInit } from '@angular/core';
import { AddDtsComponent } from '../add-dts/add-dts.component';
import { MatDrawer } from '@angular/material/sidenav';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { AddChannelComponent } from '../add-channel/add-channel.component';
import { AddZoneComponent } from '../add-zone/add-zone.component';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SharedService } from 'src/app/Service/shared.service';
import { filterData } from 'src/app/Shared/shared/drop-down-contents/drop-down-contents.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
import { LoadConfigurationComponent } from '../load-configuration/load-configuration.component';
export interface channelListData {
 channelName:string,
 channelLength:number,
 zoneCount:number
id:number,
fibreAlarmStatus:boolean,
imageUrl:string,
deviceId:number
}
export interface DTS{
  port :string;
  createdAt:string;
  id: any;
  dtsName: string;
  channelCount: number;
  totalZoneCount: number;
  status: string;
  imageUrl: string | null;
  connectionType: string;
  ipAddress: string;
  slaveId: number | null;
  com: string | null;
}
interface SelectedName {
  content: string;
  checked: boolean;
}
@Component({
  selector: 'app-dts-channel-list',
  templateUrl: './dts-channel-list.component.html',
  styleUrls: ['./dts-channel-list.component.scss']
})
export class DtsChannelListComponent implements OnInit {
  channelNamesList: filterData[] = [];
  currentTab: string = 'DTS Management/Channels';
  pagename:string="channelList"
  tableData!:channelListData[] 
  drawer!: MatDrawer;
  isDropdownOpen: boolean = false;
  searchTerm: string = '';
  isLoading: boolean = true;
  hasData: boolean =false;
  dataSource:any;
  selectedDts: any;
  selectedDtsId:any;
  selectedDtsName: string = ''; 
  channelId:any
  roleId:any
  DTSlist :DTS[]=[];
  enableComponents: boolean = false;
  deviceId: any;
  dtsName: any;
  dropdownOpen = false;
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

  toggleDropdown() {
    this.dropdownOpen = !this.dropdownOpen;
  }
  
 
constructor(private readonly dialog:MatDialog,
  private readonly dtsService:DtsManagementService,
  private  readonly sharedService:SharedService,
  private readonly socketService:SocketService,
 
){
    this.getRoleid();
  }
  ngOnInit(): void {
   this.onGetDtslist();
   this.getLiveStream();
  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  getRoleid(){
    this.roleId= this.sharedService.getroleId();
   }
  displayedColumns: string[] = ['channelName','noOfZones','length','status','action' ];
  onGetDtslist(){
    this.dtsService.GetData().subscribe((response:any)=>{
      this.DTSlist=response.data
   if (this.DTSlist.length > 0) {
    const defaultDts = this.DTSlist[0]; 
    this.selectDts(defaultDts);
     
    }
    else {
      this.DTSlist = [];
      this.deviceId = null;
      this.dtsName = null;
    }
   })
     
  }

selectDts(element:any) {
   
  this.deviceId=element.id
  this.dtsName=element.dtsName;
  this.filterPayload.deviceId = this.deviceId;

  this.onGetChannelList();
}

  onGetChannelList(){
   let payload={
   deviceId:this.deviceId,
   }
    this.dtsService.getChannelData(payload).subscribe((response: any) => {
      this.isLoading = false;
      if(response.data.length>0){
        this.hasData = true;

      }else{
        this.hasData=false;
      }
      this.tableData=response.data;

      this.dataSource = new MatTableDataSource(this.tableData);
      this.filter();
    });
  }

  
getImageForStatus(fibreAlarmStatus: boolean): string {
  if (fibreAlarmStatus === true) {
      return  '/assets/erroricon.svg';
  } else {
      return '/assets/activeicon.svg'; 
  }
}


updateChannel(updateType:any,i:any){
 
  console.log("click",updateType)
  const updateDialogRef = this.dialog.open(AddChannelComponent, {
    width:'30%',
    height:'auto',
  data:{
    deviceId:this.deviceId,
    type:updateType,
    editData: updateType == 'edit' ? this.setEditData(i) : null

  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.onGetChannelList();
  });
}
openLoadConfiguration(){
  const loadDialogRef = this.dialog.open(LoadConfigurationComponent, {
    width:'40%',
    height:'auto',
    data:{
      mode:'channel',
      deviceId:this.deviceId,
      dtsName:this.dtsName
    },
    disableClose: true
  })
  loadDialogRef.componentInstance.saveClicked.subscribe(() => {
    this.onGetChannelList();
  });
}
setEditData(i:any){
  let data = {
    channelId: i.id,
 dtsName: i.dtsName,
  channelName: i.channelName,
  channelLength:i.channelLength,
  zoneCount: i.zoneCount,
  fibreAlarmStatus: i.status,
imageUrl: i.imageUrl,
deviceId:i.deviceId,

  }
  return data;
}
addZones(updateType:any,i:any){
  console.log(i)
  const updateDialogRef = this.dialog.open(AddZoneComponent, {
    width:'35%',
    height:'auto',
  data:{
channelId:i.id,
connectionType:i.Dt.connectionType,

type:updateType

  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.onGetChannelList();
  });
}

onDeleteChannel(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the Channel?',
      heading:'Delete Channel'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.onGetChannelList();
    }
  });
}
onDelete(element:any){
  console.log(element)
this.dtsService.deleteChannel({ id: element.id }).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
this.onGetChannelList();

})
}
toggleComponents() {
  this.enableComponents = !this.enableComponents;
  this.filter();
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
filterPayload={
  deviceId: null,
  channelNames:{}
}
filter() {
  this.channelNamesList = [];
 
  if (this.tableData) {
    this.tableData.forEach((item: any) => {
      this.channelNamesList.push({ content: item.channelName, checked: true });
    });
    this.channelNamesList.unshift({ content: 'All', checked: true });
  }
  console.log(this.channelNamesList)
  this.dtsService.filterClearClicked.emit();

}

onApplyClick(): void {
  let selectedChannel = this.setFilterPayload(this.channelNamesList);
  if (selectedChannel) {
    this.filterPayload.channelNames= selectedChannel;
  }
 this.dtsService.channelFilter(this.filterPayload).subscribe((response:any)=>{
  console.log(response)
  this.dataSource = new MatTableDataSource(response.data);
    })
  }
clear(): void {
  this.setClearValue(this.channelNamesList);
  this.dtsService.filterClearClicked.emit();
  this.filterPayload.channelNames = {};
  this.onGetChannelList();
}
setClearValue(list: filterData[]) {
  list.forEach((element) => {
    element.checked = element.content == 'All' ? true : false;
  });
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
