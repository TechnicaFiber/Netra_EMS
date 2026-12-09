import { Component, OnInit } from '@angular/core';
import { AddDtsComponent } from '../add-dts/add-dts.component';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { MatDrawer } from '@angular/material/sidenav';
import { AddZoneComponent } from '../add-zone/add-zone.component';
import { AddSubZoneComponent } from '../add-sub-zone/add-sub-zone.component';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SharedService } from 'src/app/Service/shared.service';
import { filterData } from 'src/app/Shared/shared/drop-down-contents/drop-down-contents.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
import { LoadConfigurationComponent } from '../load-configuration/load-configuration.component';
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
export interface Channel{
  channelName:any
}
export interface zoneData {
  id: number,
zoneName: string,
zoneStart: number,
zoneStop: number,
zoneStartX: number,
zoneStartY: number,
zoneStopX: number,
zoneStopY: number,
relay:number,
maxTempEnable: boolean,
maxTempValue: number,
minTempEnable: false,
minTempValue: number,
tempRateEnable: true,
tempRateValue: number,
prealarmEnable: true,
prealarmValue:number,
deviationAlarmEnable: true,
deviationAlarmValue:number,
imageUrl: string,
channelId: number,
subzoneCount:string,
channelName: string,
dtsName: string,
alarmStatus:boolean,
coordinates: Coordinates[];
width:number
 }
 export interface Coordinates {
  zoneStartX: number,
  zoneStartY: number,
  zoneStopX: number,
  zoneStopY: number,
}
@Component({
  selector: 'app-dts-zone-list',
  templateUrl: './dts-zone-list.component.html',
  styleUrls: ['./dts-zone-list.component.scss']
})
export class DtsZoneListComponent implements OnInit {
  currentTab: string = 'DTS Management/Zones';
  pagename='zoneList'
  tableData!:zoneData[] 

  drawer!: MatDrawer;
  channelList: string[] = ["Channel 1", "Channel 2", "Channel 3"]
  isDropdownOpen: boolean = false;
  searchTerm: string = '';
  isLoading: boolean = true;
  hasData: boolean =false;
  dtsName:any;
  channelName:any;
  deviceId:any;
  channelId:any;
  selectedDtsId:any;
  roleId:any
  selectedDtsName: string = ''; 
  DTSlist :DTS[]=[];
  Channelist: Channel[]=[]
  channelfirstName:any;
  zoneNamesList: filterData[] = [];

  sidebarOpen: boolean = true;


  enableComponents: boolean = false;
  connectionType: any;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor(private readonly dialog:MatDialog,
  private readonly dtsService:DtsManagementService,
  private readonly sharedService:SharedService,
  private readonly socketService:SocketService
){
    this.getRoleid();
}
  ngOnInit(): void {
    this.onGetDtslist();
  }
  getRoleid(){
    this.roleId= this.sharedService.getroleId();
   }
   onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
onGetDtslist(){
  this.dtsService.GetData().subscribe((response:any)=>{
    this.DTSlist=response.data
   if (this.DTSlist.length > 0) {
    const defaultDts = this.DTSlist[0]; 
    this.selectDts(defaultDts);
  }
  else{
    this.DTSlist = [];
    this.deviceId = null;
    this.dtsName = null;
  
  }
  }); 
   
}
selectDts(element:any){
  this.deviceId=element.id
  this.dtsName=element.dtsName;
  this.getChannellist();
}
selectChannel(element:any){
  this.channelId=element.id;
  this.channelName=element.channelName;
  this.connectionType=element.Dt.connectionType;
  console.log(this.connectionType)

  this.filterPayload.channelId = this.channelId;

  this.getZoneList();

}
  getChannellist(){
    let channelBody={
      deviceId:this.deviceId
    } 
    this.dtsService.getChannelData(channelBody).subscribe((response:any)=>{
      const allchannels= response.data
      this.Channelist=allchannels;
      if(this.Channelist.length>0){
        const defaultChannel=this.Channelist[0];
        this.selectChannel(defaultChannel);
      }
      else {
        this.Channelist = [];
        this.channelId = null;
        this.channelName = null;
        this.connectionType = null;
        this.hasData = false;
      }
    })
  }
  getZoneList(){
    let payload={
      deviceId:this.deviceId,
      channelId:this.channelId
    }
    this.dtsService.getZoneList(payload).subscribe((response: any) => {
      this.isLoading = false;
      console.log(response)
      if(response.data.length>0){
        this.hasData = true;

      }
      this.tableData=response.data;
      this.dataSource = new MatTableDataSource(this.tableData);
      this.filter();

    });
  }
  dataSource = new MatTableDataSource<any>(this.tableData);

  displayedColumns: string[] = ['zoneName','noOfSubZones','zoneStart','zoneStop','status','action' ];
  getImageForStatus(alarmStatus: boolean): string {
    if (alarmStatus === false) {
        return  '/assets/activeicon.svg';
    } else {
        return '/assets/erroricon.svg'; 
    }
  }

openLoadConfiguration(){
  const loadDialogRef = this.dialog.open(LoadConfigurationComponent, {
    width:'40%',
    height:'auto',
    data:{
      mode:'zone',
      deviceId:this.deviceId,
      dtsName:this.dtsName
    },
    disableClose: true
  })
  loadDialogRef.componentInstance.saveClicked.subscribe(() => {
    if (this.channelId) {
      this.getZoneList();
    } else {
      this.getChannellist();
    }
  });
}
onUpdateClick(updateType:any,i:any){
  const updateDialogRef = this.dialog.open(AddZoneComponent, {
    width:'35%',
    height:'auto',
  data:{
channelId:this.channelId,
connectionType:this.connectionType,
type:updateType,
editData:updateType == 'edit' ? this.setEditData(i) : null
  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.getZoneList();
  });
}
setEditData(i:any){
  let data = {
    id: i.id,
zoneName: i.zoneName,
zoneStart: i.zoneStart,
zoneStop: i.zoneStop,
coordinates: i.coordinates ,
relay:i.relay,
maxTempEnable: i.maxTempEnable,
maxTempValue: i.maxTempValue,
minTempEnable: i.minTempEnable,
minTempValue: i.minTempValue,

tempRateEnable: i.tempRateEnable,
tempRateValue: i.tempRateValue,
prealarmEnable: i.prealarmEnable,
prealarmValue:i.prealarmValue,
deviationAlarmEnable: i.deviationAlarmEnable,
deviationAlarmValue:i.deviationAlarmValue,
imageUrl: i.imageUrl,
channelId: i.channelId,
subzoneCount:i.subzoneCount,
channelName: i.channelName,
dtsName: i.dtsName,
width:i.width
  }
  return data;
}
onDeleteZone(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the Zone?',
      heading:'Delete Zone'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.getZoneList();
    }
  });
}
onDelete(element:any){
this.dtsService.deleteZone({ id: element.id }).subscribe((response:any)=>{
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
    this.getZoneList();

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
addSubZones(updateType:any,i:any){
  console.log(i)
  const updateDialogRef = this.dialog.open(AddSubZoneComponent, {
    width:'30%',
    height:'auto',
  data:{
zoneId:i.id,
 type:updateType

  },
    disableClose: true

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
  channelId: null,
  zoneNames:{}
}
filter() {
  this.zoneNamesList = [];
 
  if (this.tableData) {
    this.tableData.forEach((item: any) => {
      this.zoneNamesList.push({ content: item.zoneName, checked: true });
    });
    this.zoneNamesList.unshift({ content: 'All', checked: true });
  }
  this.dtsService.filterClearClicked.emit();

}

onApplyClick(): void {
  let selectedZone = this.setFilterPayload(this.zoneNamesList);
  if (selectedZone) {
    this.filterPayload.zoneNames= selectedZone;
  }
 this.dtsService.zoneFilter(this.filterPayload).subscribe((response:any)=>{
  console.log(response)
  this.dataSource = new MatTableDataSource(response.data);
    })
  }
clear(): void {
  this.setClearValue(this.zoneNamesList);
  this.dtsService.filterClearClicked.emit();
  this.filterPayload.zoneNames = {};
  this.getZoneList();
}
setClearValue(list: filterData[]) {
  list.forEach((element) => {
    element.checked = element.content == 'All' ? true : false;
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

async getLiveStream() {
console.log("socket-livestream");

this.socket = await this.socketService.socketConnect();

this.socket.on('latestalarmCameraPopup', (data: any) => {
  console.log("latestalarmCameraPopup:", data);
this.openCameraLive(data);
 
});


}
}
