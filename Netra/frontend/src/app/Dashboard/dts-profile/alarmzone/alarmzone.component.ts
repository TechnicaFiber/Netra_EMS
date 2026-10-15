import { isPlatformServer } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { AlarmService } from 'src/app/Service/alarm.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-alarmzone',
  templateUrl: './alarmzone.component.html',
  styleUrls: ['./alarmzone.component.scss'],
})
export class AlarmzoneComponent {
  @Input() channelId:any
  private socket :any
  zoneDetails:zone[]=[]
  selectedZone:any
  selectedZoneId:string=''
  selectedChannel:any
  selectedDistance:any
  
  selectedAvgTemp: any;
  selectedMaxPos: any;
  selectedMinPos: any;
  selectedRate: any;
  selectedMaxRate: any;

  selectedMaxTempEnable: any;
  selectedMaxtemp: any;
  selectedMinTempEnable: any;
  selectedMintemp:any
  selectedTempRateEnable: any;
  selectedTempRate:any
  selectedDeviationAlarmEnable: any;
  selecteddeviation:any
  selectedPrealarmEnable:any
  selectedPrealarmDTSValue:any

  zoneInfos:any
  selectedmaxTemperatureAlarmTriggered:any
  selectedmaxTemperatureAlarmTriggeredValue:any
  selectedminTemperatureAlarmTriggered:any
  selectedminTemperatureAlarmValue:any
  selectedrateAlarmTriggered:any
  selectedrateAlarmValue:any
  selectedpreAlarmTriggered:any
  selectedpreAlarmValue:any
  selecteddeviationAlarmTriggered:any
  selecteddeviationAlarmValue:any
  constructor(private alarmservice:AlarmService,
    private readonly sharedservice:SharedService,
    private readonly socketservice:SocketService){
    
    this.initialSelectedValue();
  }

  ngOnInit(){
    this.initialSelectedValue();
if(this.channelId){
  this.updateLeftContent(null);
}

  }

  ngOnChanges(){
    if(this.channelId){
      this.initialSelectedValue();
    }
    
    
  }

selectedchannelname:any
 updateLeftContent(item:any){
  console.log(item)
  this.selectedchannelname=null;
  this.selectedZone = null;
  this.selectedZoneId = '';
  this.selectedChannel = null;
  this.selectedDistance='';
  this.selectedAvgTemp = null

  this.selectedMaxtemp = null
  this.selectedMaxTempEnable = null
  this.selectedMinTempEnable = null
  this.selectedMintemp = null
  this.selectedTempRateEnable = null
  this.selectedTempRate = null
  this.selectedDeviationAlarmEnable = null
  this.selecteddeviation = null
  this.selectedPrealarmEnable=null
  this.selectedPrealarmDTSValue =null
if(item){
  this.selectedZone = item 
  this.selectedchannelname = item.Channel.channelName
  this.selectedZoneId= item.zoneName
  this.selectedChannel = item.Channel
  this.selectedDistance = item.zoneStart +'m'+ '-'+ item.zoneStop +'m'
  this.selectedAvgTemp = item.Avgtemp
  

  this.selectedMaxtemp = item.maxTempValue
  this.selectedMaxTempEnable = item.maxTempEnable
  this.selectedMinTempEnable = item.minTempEnable
  this.selectedMintemp = item.minTempValue
  this.selectedTempRateEnable = item.tempRateEnable
  this.selectedTempRate = item.tempRateValue
  this.selectedDeviationAlarmEnable = item.deviationAlarmEnable
  this.selecteddeviation = item.deviationAlarmValue
  this.selectedPrealarmEnable = item.prealarmEnable
  this.selectedPrealarmDTSValue = item.prealarmValue
}
    if(item?.ZoneAlarmInfos && item?.ZoneAlarmInfos.length >0){
      const firstZoneAlarmInfo = item.ZoneAlarmInfos[0]
      
      this.selectedmaxTemperatureAlarmTriggered = firstZoneAlarmInfo.maxTemperatureAlarmTriggered
      this.selectedmaxTemperatureAlarmTriggeredValue = firstZoneAlarmInfo.maxTemperatureAlarmValue
      this.selectedminTemperatureAlarmTriggered =firstZoneAlarmInfo.minTemperatureAlarmTriggered
      this.selectedminTemperatureAlarmValue = firstZoneAlarmInfo.minTemperatureAlarmValue

      
      this.selectedrateAlarmTriggered =firstZoneAlarmInfo.rateAlarmTriggered
      this.selectedrateAlarmValue = firstZoneAlarmInfo.rateAlarmValue
      this.selectedpreAlarmTriggered = firstZoneAlarmInfo.preAlarmTriggered
      this.selectedpreAlarmValue = firstZoneAlarmInfo.preAlarmValue
      this.selecteddeviationAlarmTriggered = firstZoneAlarmInfo.deviationAlarmTriggered
      this.selecteddeviationAlarmValue = firstZoneAlarmInfo.deviationAlarmValue
      
    }

     this.selecteddeviation = item.deviationAlarmValue
     this.selectedRate = item.tempRateValue
     this.selectedMaxRate = item.MaxRate
 }

 initialSelectedValue(){
  this.selectedchannelname = null
  this.selectedZone = null;
  this.selectedZoneId = '';
  this.selectedChannel = null;
  this.selectedDistance='';
  this.selectedAvgTemp = null

  this.selectedMaxtemp = null
  this.selectedMaxTempEnable = null
  this.selectedMinTempEnable = null
  this.selectedMintemp = null
  this.selectedTempRateEnable = null
  this.selectedTempRate = null
  this.selectedDeviationAlarmEnable = null
  this.selecteddeviation = null
  this.selectedpreAlarmTriggered =null
  this.selectedminTemperatureAlarmTriggered=null
  this.selectedPrealarmEnable = null
  this.selectedPrealarmDTSValue = null

  if(this.channelId && this.channelId.length > 0){

    const firstItem = this.channelId[0];
    console.log(firstItem);
    this.selectedchannelname = firstItem.Channel.channelName
    this.selectedZoneId = firstItem.zoneName;
    this.selectedMaxtemp = firstItem.maxTempValue
     this.selectedMaxTempEnable = firstItem.maxTempEnable
     this.selectedMinTempEnable = firstItem.minTempEnable
     this.selectedMintemp = firstItem.minTempValue
     this.selectedTempRateEnable = firstItem.tempRateEnable
     this.selectedTempRate = firstItem.tempRateValue
     this.selectedDeviationAlarmEnable = firstItem.deviationAlarmEnable
     this.selecteddeviation = firstItem.deviationAlarmValue
     this.selectedPrealarmEnable = firstItem.prealarmEnable
     this.selectedPrealarmDTSValue = firstItem.prealarmValue
     
     
     this.selectedDistance = firstItem.zoneStart +'m'+ '-'+ firstItem.zoneStop +'m'
console.log(firstItem.ZoneAlarmInfos)

     if(firstItem.ZoneAlarmInfos && firstItem.ZoneAlarmInfos.length>0) {
      const firstAlarmInfo = firstItem.ZoneAlarmInfos[0]
      console.log(firstAlarmInfo)
      this.selectedmaxTemperatureAlarmTriggered = firstAlarmInfo.maxTemperatureAlarmTriggered
      this.selectedmaxTemperatureAlarmTriggeredValue = firstAlarmInfo.maxTemperatureAlarmValue
      this.selectedminTemperatureAlarmTriggered =firstAlarmInfo.minTemperatureAlarmTriggered
      this.selectedminTemperatureAlarmValue = firstAlarmInfo.minTemperatureAlarmValue
      this.selectedrateAlarmTriggered =firstAlarmInfo.rateAlarmTriggered
      this.selectedrateAlarmValue = firstAlarmInfo.rateAlarmValue
      this.selectedpreAlarmTriggered = firstAlarmInfo.preAlarmTriggered
      console.log(this.selectedpreAlarmTriggered)
      this.selectedpreAlarmValue = firstAlarmInfo.preAlarmValue
      this.selecteddeviationAlarmTriggered = firstAlarmInfo.deviationAlarmTriggered
      this.selecteddeviationAlarmValue = firstAlarmInfo.deviationAlarmValue
     }

 
  }
 }

 async getSocketData(){
  this.socket = await  this.socketservice.socketConnect();
  this.socket.emit('systemstate')
  this.socket.on('systemstate',(data:any)=>{

  })
  
}

}

export interface zone{
  "channel":any,
    "zoneName": any,
    "maxTempEnable": boolean,
    "maxTempValue": number,
    "minTempEnable": boolean,
    "minTempValue": any,
    "tempRateEnable": boolean,
    "tempRateValue": number,
    "deviationAlarmEnable": boolean,
    "deviationAlarmValue": number,
    "zoneStart":number,
    "zoneStop":number,
    "ZoneAlarmInfos":ZoneAlarmInfos[]
}
export interface ZoneAlarmInfos{
    "id":number,
    "maxTemperatureAlarmTriggered":boolean
    "maxTemperatureAlarmValue":number,
    "minTemperatureAlarmTriggered":boolean
    "minTemperatureAlarmValue": number,
    "rateAlarmTriggered": boolean,
    "rateAlarmValue": number,
    "preAlarmTriggered": boolean,
    "preAlarmValue": number,
    "deviationAlarmTriggered": boolean,
    "deviationAlarmValue": number
}
