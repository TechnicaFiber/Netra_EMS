import { Component, Input } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { RoomconfigService } from 'src/app/Service/roomconfig.service';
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
  channelName:any;
  id: any;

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
@Component({
  selector: 'app-dtsconfig',
  templateUrl: './dtsconfig.component.html',
  styleUrls: ['./dtsconfig.component.scss']
})
export class DtsconfigComponent {
  @Input() roomId: number | null = null;
  form: any;
  DTSlist :DTS[]=[];
  Channelist: Channel[]=[]
  ZoneList:zoneData[]=[]
  deviceId:any;
  dtsName:any;
  channelId:any;
  channelName:any;
  zoneId: any;
  zoneName: any;
    selectedRoomId:any=''
  treeData: any[] = []; 
  constructor(private readonly fb: FormBuilder, 
    private readonly dtsService:DtsManagementService, private roomcofigservice:RoomconfigService) {}

  ngOnInit(): void {
    this.onGetDtslist()
    this.getDTS()
    this.form = this.fb.group({
      dtsName: [''],
      channelName: [''],
      zoneName: ['']
    });
    console.log('Received Room ID:', this.roomId);
}
onGetDtslist(){
  this.dtsService.GetData().subscribe((response:any)=>{
    this.DTSlist=response.data
   if (this.DTSlist.length > 0) {
    const defaultDts = this.DTSlist[0]; 
    this.selectDts(defaultDts);
  }
  }); 
   console.log("cknsdkncs");
   
}
selectDts(element:any){
  this.deviceId=element.id
  this.dtsName=element.dtsName;
  this.form.controls['dtsName'].setValue(element.id);
  this.getChannellist();
}
selectChannel(element:any){
  this.channelId=element.id;
  this.channelName=element.channelName;
  this.form.controls['channelName'].setValue(element.id);
  this.getZoneList();

}
  getChannellist(){
    let channelBody={
      deviceId:this.deviceId
    } 
    this.dtsService.getChannelData(channelBody).subscribe((response:any)=>{
      const allchannels= response.data;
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
      const allZones= response.data;
      this.ZoneList=allZones;
      if(this.ZoneList.length>0){
        const defaultZone=this.ZoneList[0];

        this.selectZone(defaultZone);
      }

    });
  }
  selectZone(element:any){
    this.zoneId=element.id;
    this.zoneName=element.zoneName;
    this.form.controls['zoneName'].setValue(element.id);
  }
  onDtsChange(event: any) {
    const selectedDts = this.DTSlist.find(dts => dts.id == event.target.value);
    if (selectedDts) {
      this.selectDts(selectedDts);
    }
  }
  onChannelChange(event: any) {
    const selectedChannel = this.Channelist.find(channel => channel.id == event.target.value);
    if (selectedChannel) {
      this.selectChannel(selectedChannel);
    }
  }

  onZoneChange(event: any) {
    const selectedZone = this.ZoneList.find(zone => zone.id == event.target.value);
    if (selectedZone) {
      this.selectZone(selectedZone);
    }
  }
  addToTree() {
    const dts = this.DTSlist.find(dts => dts.id == this.form.value.dtsName);
    const channel = this.Channelist.find(channel => channel.id == this.form.value.channelName);
    const zone = this.ZoneList.find(zone => zone.id == this.form.value.zoneName);

    if (dts && channel && zone) {
      let dtsNode = this.treeData.find(node => node.id == dts.id);
      if (!dtsNode) {
        dtsNode = { ...dts, channels: [] };
        this.treeData.push(dtsNode);
      }

      let channelNode = dtsNode.channels.find((ch: { id: any; }) => ch.id == channel.id);
      if (!channelNode) {
        channelNode = { ...channel, zones: [] };
        dtsNode.channels.push(channelNode);
      }

      let zoneNode = channelNode.zones.find((z: { id: number; }) => z.id == zone.id);
      if (!zoneNode) {
        zoneNode = { ...zone };
        channelNode.zones.push(zoneNode);
      }
    }
    console.log(this.treeData);
    
  }

  toggleExpandCollapse(node: any) {
    node.expanded = !node.expanded;
  }

 getDTS(){
  let payload ={
    id:this.roomId
  }
this.roomcofigservice.getroomDTS(payload).subscribe((response:any)=>{
  console.log(response);
  this.treeData = response.data
})
}
}

