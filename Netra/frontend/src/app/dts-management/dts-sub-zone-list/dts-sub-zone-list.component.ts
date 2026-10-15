import { Component, OnInit } from '@angular/core';
import { AddDtsComponent } from '../add-dts/add-dts.component';
import { MatDrawer } from '@angular/material/sidenav';
import { MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { AddSubZoneComponent } from '../add-sub-zone/add-sub-zone.component';
import { SharedService } from 'src/app/Service/shared.service';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { filterData } from 'src/app/Shared/shared/drop-down-contents/drop-down-contents.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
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
alarmStatus:boolean
 }
 export interface subZoneData{
  id: number,
  subzoneName: string,
  subzoneStart: number,
  subzoneStop: number,
  zoneId: number,
  zoneName:string,
  channelName: string,
  dtsName: string
 }
@Component({
  selector: 'app-dts-sub-zone-list',
  templateUrl: './dts-sub-zone-list.component.html',
  styleUrls: ['./dts-sub-zone-list.component.scss']
})
export class DtsSubZoneListComponent implements OnInit{
  currentTab: string = 'DTS Management/Sub Zones';
pagename:string="subZoneList"
  drawer!: MatDrawer;
  isDropdownOpen: boolean = false;
  searchTerm: string = '';
  isLoading: boolean = true;
  hasData: boolean =false;
  tableData!:subZoneData[] 
  subzoneNamesList: filterData[] = [];

  roleId:any
  enableComponents: boolean = false;
  DTSlist :DTS[]=[];
  Channelist: Channel[]=[]
  ZoneList:zoneData[]=[]
  deviceId:any;
  dtsName:any;
  channelId:any;
  channelName:any;
  zoneId: any;
  zoneName: any;
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

 
 
constructor(private readonly dialog:MatDialog,private  readonly sharedService:SharedService,
 private readonly dtsService:DtsManagementService,
 private readonly socketService:SocketService
){
  this.getRoleid();
}
  ngOnInit(): void {
    this.onGetDtslist();
    }
    displayedColumns: string[] = ['subzoneName','zoneStart','zoneStop','status','action' ];

  dataSource = new MatTableDataSource<any>(this.tableData);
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
        
      })
    }
   
    getZoneList(){
      let payload={
        deviceId:this.deviceId,
        channelId:this.channelId
      }
      console.log(payload)
      this.dtsService.getZoneList(payload).subscribe((response: any) => {
        const allZones= response.data
        this.ZoneList=allZones;
        if(this.ZoneList.length>0){
          const defaultZone=this.ZoneList[0];

          this.selectZone(defaultZone);
        }
        else {
          this.ZoneList = [];
        
          this.hasData = false;
        }
  
      });
    }
    selectZone(element:any){
      this.zoneId=element.id;
      this.zoneName=element.zoneName;
      this.filterPayload.zoneId = this.zoneId;
      this.getSubzoneList();
    
    }
    getSubzoneList(){
      let payload={
        deviceId:this.deviceId,
        channelId:this.channelId,
        zoneId:this.zoneId
      }
      this.dtsService.getSubzone(payload).subscribe((response:any)=>{
        this.isLoading = false;
        if(response.data.length>0){
          this.hasData = true;
  
          
        }
        else {
          
          this.hasData = false;
        }
        this.tableData=response.data;
        this.dataSource = new MatTableDataSource(this.tableData);
        this.filter();
      })
    }
    getImageForStatus(alarmStatus: boolean): string {
      if (alarmStatus === false) {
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

updateClick(updateType:any, i:any){
  console.log("click",i)
  const updateDialogRef = this.dialog.open(AddSubZoneComponent, {
    width:'30%',
    height:'auto',
  data:{
zoneId:this.zoneId,
type:updateType,
editData:updateType == 'edit' ? this.setEditData(i) : null

  },
    disableClose: true

  })
  updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.getSubzoneList();
  });
}
  setEditData(i: any) {
    let data={
      id: i.id,
      subzoneName: i.subzoneName,
      subzoneStart: i.subzoneStart,
      subzoneStop: i.subzoneStop,
      zoneId: i.zoneId,
    }
   
    return data;

  }
  onDeleteClick(i:any){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete the Sub Zone?',
        heading:'Delete Sub Zone'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
        this.onDelete(i);
       
      }
    });
  }
  onDelete(element:any){
    console.log(element)
  this.dtsService.deleteSubzone({ id: element.id }).subscribe((response:any)=>{
  this.getSubzoneList();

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
    zoneId: null,
    subzoneNames:{}
  }
  filter() {
    this.subzoneNamesList = [];
   
    if (this.tableData) {
      this.tableData.forEach((item: any) => {
        this.subzoneNamesList.push({ content: item.subzoneName, checked: true });
      });
      this.subzoneNamesList.unshift({ content: 'All', checked: true });
    }
    console.log(this.subzoneNamesList)
    this.dtsService.filterClearClicked.emit();
  
  }
  
  onApplyClick(): void {
    let selectedZone = this.setFilterPayload(this.subzoneNamesList);
    if (selectedZone) {
      this.filterPayload.subzoneNames= selectedZone;
    }
   this.dtsService.subzoneFilter(this.filterPayload).subscribe((response:any)=>{
    console.log(response)
    this.dataSource = new MatTableDataSource(response.data);
      })
    }
  clear(): void {
    this.setClearValue(this.subzoneNamesList);
    this.dtsService.filterClearClicked.emit();
    this.filterPayload.subzoneNames = {};
    this.getSubzoneList();
  }
  setClearValue(list: filterData[]) {
    list.forEach((element) => {
      element.checked = element.content == 'All' ? true : false;
    });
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

  this.socket.on('latestalarmCameraPopup', (data: any) => {
    console.log("latestalarmCameraPopup:", data);
this.openCameraLive(data);
   
  });

 
}



}
