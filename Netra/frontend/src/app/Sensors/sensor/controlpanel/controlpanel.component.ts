import { Component, OnInit } from '@angular/core';
import { FlatTreeControl } from '@angular/cdk/tree';
import { MatTreeFlatDataSource, MatTreeFlattener } from '@angular/material/tree';
import {MatSort, Sort, MatSortModule} from '@angular/material/sort';
import { MatDialog } from '@angular/material/dialog';
import { AddPanelComponent } from '../add-panel/add-panel.component';
import { SensorService } from 'src/app/Service/sensor.service';
import { EditSensorComponent } from '../edit-sensor/edit-sensor.component';
import { SmokedialogComponent } from '../smokedialog/smokedialog.component';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { AddsensortypeComponent } from '../addsensortype/addsensortype.component';


@Component({
  selector: 'app-controlpanel',
  templateUrl: './controlpanel.component.html',
  styleUrls: ['./controlpanel.component.scss']
})
export class ControlpanelComponent implements OnInit {
  currentTab: string = 'Panels and Sensors';
  SensorChecked: boolean = true; 
  hasData: boolean = false;
  isFilterVisible: boolean = false;
  hasPanel: boolean = false;
  PANEL_TREE_DATA:FoodNode[]=[]
  dataSource :MatTreeFlatDataSource<FoodNode,any>
  displayedColumns: string[] = ['name','status','action','temperatureThreshold','humidityThreshold'];
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

  treeControl: FlatTreeControl<FoodNode>;
  treeFlattener?: MatTreeFlattener<FoodNode, any>;
 
  constructor( private readonly dialog: MatDialog, private readonly socketService:SocketService,
    private sensorservice:SensorService) {
    this.treeFlattener = new MatTreeFlattener(
      this.transformer,
      node => node.level || 0,  
      node => node.expandable === true,  
      node => node.children || []  
    );
    
    this.treeControl = new FlatTreeControl<FoodNode>(
      node => node.level || 0, 
      node => node.expandable === true  
    );

    this.dataSource = new MatTreeFlatDataSource(this.treeControl, this.treeFlattener);
  }

  ngOnInit() {
    this.fetchpanellistData();
   this.getLiveStream()

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
panelList:any=[]


fetchpanellistData(){
  this.sensorservice.getlistPannelwithsensor().subscribe((response:any)=>{
    this.panelList = response.data;
    console.log("Original Panellist",this.panelList);
    const panelData = response.data.map((panel:any)=>({
      type:'Panel',
      id:panel.panelId,
      name:panel.panelName,
      expandable:true,
      children:this.groupBySensorType(panel.loopCards)
    }))
    this.PANEL_TREE_DATA =[...panelData];
    this.updateDataSource();
    this.fetchSensoronlylist()
    console.log("Transofomed Panel",this.PANEL_TREE_DATA);
    
  })
}

groupBySensorType(loopCards:any[]){
  const groupedData:{[key:string]:any[]}={};
  loopCards.forEach(loopCard=>{
    Object.entries(loopCard.sensorsGroupedByType).forEach(([sensorType, sensors]) => {
      if (!groupedData[sensorType]) {
        groupedData[sensorType] = [];
      }
      groupedData[sensorType].push(
        ...(sensors as any[]).map(sensor => ({
          id: sensor.id,
          name: sensor.name,
          status: sensor.status ? sensor.status : 'Active',
          expandable: false
        }))
      );
    });
  });
  return Object.entries(groupedData).map(([sensorType, sensors]) => ({
    name: sensorType,
    expandable: true,
    children: sensors
  }));
}

fetchSensoronlylist(){
  this.sensorservice.gethumiditylist().subscribe((response:any)=>{
    console.log(response);
    const additionalsensors = response.data.map((sensor: any) => ({
      id: sensor.id,
      name: sensor.name,
      status: sensor.isOnline ? 'Online' : 'Offline',
      expandable:false,
      temperatureThreshold:sensor.temperatureThreshold,
      humidityThreshold:sensor.humidityThreshold,
      temperatureCompare:sensor.temperatureCompare,
      humidityCompare:sensor.humidityCompare,
      ip:sensor.ip,
      port:sensor.port,
      type:'Humidity Sensor'
    }));
    
    this.PANEL_TREE_DATA.push(...additionalsensors)
    this.updateDataSource();
  })
}
updateDataSource() {
  this.dataSource.data = this.PANEL_TREE_DATA;
}

  transformer =(node:FoodNode,level:number)=>{
    return{
      expandable: node.expandable||false,
      id:node.id,
      name:node.name,
      status:node.status,
      temperatureThreshold:node.temperatureThreshold,
      humidityThreshold:node.humidityThreshold,
      ip:node.ip,
      port:node.port,
      temperatureCompare:node.temperatureCompare,
      humidityCompare:node.humidityCompare,
      slaveid:node.slaveid,
      totalloopcard:node.totalloopcard,
      level:level,
      type:node.type
    }
  }
  hasChild = (_:number,node:FoodNode)=>node.expandable;

  toggleAllChildren(node:FoodNode){
    if(this.treeControl?.isExpanded(node)){
      this.treeControl.collapse(node);
    }else{
      this.treeControl?.expand(node);
      if(node.children){
        node.children.forEach((child:FoodNode)=>this.treeControl.expand(child))
      }
    }
  }

  toggleFilter() {
    this.isFilterVisible = !this.isFilterVisible;
  }

  openDialog(){
    const dialogRef = this.dialog.open(AddPanelComponent,{
      maxHeight:'800px',
      data: {message:'Adding'},
    });
    dialogRef.afterClosed().subscribe(result=>{
      console.log('Dialog:${result}');
      this.fetchpanellistData();
    })
    dialogRef.componentInstance.saveClicked.subscribe((result)=>{
      this.fetchpanellistData();
    })
  }

  individualdata:any
  getsmokesensorlist(){
    this.sensorservice.getsmokesensorlist({pannelId:this.smokePanelID}).subscribe((response:any)=>{
      console.log(response.data);
      this.individualdata=response.data[0]
      console.log(this.individualdata);
      
      
     })
  }
smokePanelID:any
  updatePanelsensors(sensorType: any,i:any){
    console.log(i);
   if(i.type==="Sensor"||i.type=="Humidity Sensor"){
    console.log('Editing Sensor:',i);
    const updateDialogRef = this.dialog.open(AddsensortypeComponent,{
      width:'',
      height:'',
      data:{
        type:'edit',
        editData: sensorType == 'humidity' ? this.setEditData(i) : null
      },
      disableClose:true
    })
    updateDialogRef.componentInstance.saveClicked.subscribe((response:any)=>{
      this.fetchpanellistData();
   })
   }
   else{
    this.smokePanelID= i.id

    this.sensorservice.getsmokesensorlist({pannelId:this.smokePanelID}).subscribe((response:any)=>{
      console.log(response.data[0]);
      
      if(response?.data?.length>0){
        this.individualdata = response.data[0];
        console.log(this.individualdata);
        const panelData = this.setPanelEditdata(this.individualdata);
        console.log(panelData);
        
        const updateDialogRef = this.dialog.open(SmokedialogComponent,{
          width:'',
          minHeight:'610px',
          maxHeight:'700px',
          data:{
            type:'edit',
            editData: panelData  
          },
          disableClose:true
        });
        updateDialogRef.componentInstance.saveClicked.subscribe((response:any)=>{
           this.fetchpanellistData();
        })
      }
    
    })

    
   }
  }

  setPanelEditdata(i:any){
    let data ={
      id:i.id,
      name: i.name,
      ipAddress:i.ipAddress,
      port:i.port,
      slaveId:i.slaveId,
      totalloopcard:i.totalloopcard,
      vendorId:i.vendorId,
      sensor:i.sensors ||[]
    }
    return data;
  }
 

  setEditData(i:any){
  let data ={
    id:i.id,
    name: i.name,
    ip:i.ip,
    port:i.port,
    status: i.status,
    temperatureThreshold:i.temperatureThreshold,
    humidityThreshold:i.humidityThreshold,
    temperatureCompare:i.temperatureCompare,
    humidityCompare:i.humidityCompare
  }
  return data;
}
  onDeleteClick(sensorType: any,i:any){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete this sensor?',
        heading:'Delete Sensor'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
        this.onDelete(sensorType,i);
      }
    });
  }
  onDelete(sensorType: any,i:any){
    if(i.type==="Sensor"||i.type=="Humidity Sensor"){
console.log("THis is HUMIdity");
 this.sensorservice.getdeletehumiditylist({ id: i.id }).subscribe((response:any)=>{
    this.setResponseStatusMessage(response);
    })
    }
    else{
      console.log("This is Panel");
      this.smokePanelID= i.id
      console.log(this.smokePanelID);
      this.sensorservice.getdeletesmokesensorlist({id:i.id}).subscribe((response:any)=>{
        this.setResponseStatusMessage(response);
      })
     
    }
   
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
        this.fetchpanellistData()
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

interface FoodNode{
  id?:any,
  name?:any,
  children?:childrenNode[],
  status?:any,
  temperatureThreshold?:any,
  humidityThreshold?:any
  temperatureCompare?:any,
  humidityCompare?:any,
  ip?:any,
  port?:any,
  slaveid?:any,
  totalloopcard?:any,
  sensor?:any
  level?:number
  expandable?:boolean
  type?:any

}
interface childrenNode{
  id?:any,
  name?:any,
  status?:any
  children?:sensorNode[]
}
interface sensorNode{
  id?:any,
  name?:any,
  status?:any
}