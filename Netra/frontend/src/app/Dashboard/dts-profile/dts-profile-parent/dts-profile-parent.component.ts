import { AfterViewInit, ChangeDetectorRef, Component, EventEmitter, OnInit, Output, ViewChild } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import {MatTreeFlatDataSource, MatTreeFlattener} from '@angular/material/tree';
import {FlatTreeControl} from '@angular/cdk/tree';
import { MatPaginator } from '@angular/material/paginator';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { SharedService } from 'src/app/Service/shared.service';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { Router } from '@angular/router';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';


@Component({
  selector: 'app-dts-profile-parent',
  templateUrl: './dts-profile-parent.component.html',
  styleUrls: ['./dts-profile-parent.component.scss']
})
export class DtsProfileParentComponent {

 currentTab: string = 'DTS List';
 dtsListChecked:boolean=true;
 TREE_DATA: FoodNode[] = [];
 @ViewChild(MatPaginator) paginator!: MatPaginator;
 treeControl: FlatTreeControl<FoodNode>;
 treeFlattener: MatTreeFlattener<FoodNode, any>;
 dataSource: MatTreeFlatDataSource<FoodNode, any>;
 roleId:any;
 sidebarOpen: boolean = true;
 socket:any
 selectedcameraid: any;
 isPopupOpen = false;

 displayedColumns: string[] = ['name', 'subzoneCount','status', 'channelCount','count','latestAlarmPosition', 'action'];

 constructor(private dtsDashboardService:DashboardService,
  private readonly socketService:SocketService,
  private readonly sharedservice:SharedService,
  public dialog: MatDialog,private cdr:ChangeDetectorRef,private router:Router) {
   this.treeFlattener = new MatTreeFlattener(
     this.transformer,
     node => node.level,
     node => node.expandable,
     node => node.children
   );
   this.treeControl = new FlatTreeControl<FoodNode>(
     node => node.level!,
     node => node.expandable!
   );
   this.dataSource = new MatTreeFlatDataSource(
     this.treeControl,
     this.treeFlattener
   );
   this.dataSource.data = this.TREE_DATA;
   this.getRoleid();

 }
 ngOnInit(): void {
   this.onGetDtsList();
       this.getLiveStream();

 }
 onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
 getRoleid(){
   this.roleId= this.sharedservice.getroleId();
  }
onGetDtsList(){
this.dtsDashboardService.getDtsList().subscribe((response:any)=>{
console.log(response)
this.TREE_DATA = response.data.map((dts: any) => ({
 id:dts.id,
 name: dts.dtsName,
 status: dts.isOnline ? (dts.status ? 'System Error' : 'Active') : '', 
 count: dts.totalZoneCount,
 channelCount:dts.channelCount,
 subzoneCount:dts.totalSubzoneCount,
 children: dts.Channels.map((channel: any) => ({
   id:channel.id,
   name: channel.channelName,
   status: dts.isOnline ? (channel.fibreAlarmStatus ? 'Alarm' : 'Active') : '', 
      count: channel.zoneCount,
   subzoneCount:channel.totalSubzoneCount,

   children: channel.Zones.map((zone: any) => ({
     id:zone.id,
     name: zone.zoneName,
     latestAlarmPosition:zone.latestAlarmPosition,
     status: dts.isOnline ? (zone.alarmStatus ? 'Alarm' : 'Active') : '',
          subzoneCount:zone.subzoneCount,

     children: zone.Subzones.map((subzone: any) => ({
       name: subzone.subzoneName,
       length: subzone.subzoneLength,
       status: dts.isOnline ? 'Active' : '',      })),
   }))
 }))
}));

this.dataSource.data = this.TREE_DATA;
});
}

 transformer = (node: FoodNode, level: number) => {
   return {
     expandable: true,
     id:node.id,
     name: node.name,
     status: node.status,
     count: node.count,
     subzoneCount:node.subzoneCount,
     channelCount:node.channelCount,
     latestAlarmPosition:node.latestAlarmPosition,
     zone: node.zone,
     level: level
   };
 }

 hasChild = (_: number, node: FoodNode) => node.expandable;
   getImageForStatus(status: string): string {
   switch (status) {
       case 'Active':
           return '/assets/activeicon.svg';
       case 'System Error':
           return '/assets/disabledicon.svg';
       case 'Alarm':
           return '/assets/disabledicon.svg';
       default:
           return ''; 
         }
}

toggleAllChildren(node: FoodNode): void {
 if (this.treeControl.isExpanded(node)) {
   this.treeControl.collapse(node);
 } else {
   this.treeControl.expand(node);
   if (node.children) {
     node.children.forEach((child: FoodNode) => this.treeControl.expand(child));
   }
 }
}

profileClick(data:any){
 const dtsID= data.id
 localStorage.setItem('dtsID', dtsID.toString());
 this.sharedservice.setDtsIDViewProfile(dtsID);
 console.log(data.id);
 this.router.navigate(['list/profile'])
}


dtsID:any
userID:any
muted:boolean = false
mutedDevices:{[key:string]:boolean}={}
resetDevices:{[key:string]:boolean}={}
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



interface FoodNode {
 id:any
 name: string;
 status: string;
 count?:number;
 zone?:any;
 latestAlarmPosition?:number;
subzoneCount?:number;
channelCount?:number;
 children?: ChannelNode[]; 
 level?: number; 
 expandable?: boolean; 
}

interface ChannelNode {
 id:any
 name: string;
 count: number;
 status: string;
 zone: any;
 latestAlarmPosition?:number;
 subzoneCount?:number;
channelCount?:number;
 children?: ZoneNode[];
}

interface ZoneNode {
 id:any
 name: string;
 status: string;
 count:number;
 zone: any;
 latestAlarmPosition?:number;
 subzoneCount?:number;
 channelCount?:number;
 children?:subZoneNode[]
}
interface subZoneNode {
 id:any
 name: string;
 status?: string;
 count:number;
 latestAlarmPosition?:number;
 subzoneCount?:number;
 channelCount?:number;
 zone?: any;
}
