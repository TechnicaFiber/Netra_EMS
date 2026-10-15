import { Component } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { NgModule } from '@angular/core';
import { ReportsService } from 'src/app/Service/reports.service';
import { SharedService } from 'src/app/Service/shared.service';
import { MatDatepickerInputEvent } from '@angular/material/datepicker';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {MatInputModule} from '@angular/material/input';
import {MatFormFieldModule} from '@angular/material/form-field';
import { DatePipe } from '@angular/common';
import { Chart } from 'chart.js/auto';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { MatDialog } from '@angular/material/dialog';

@Component({
  selector: 'app-alarmpie',
  templateUrl: './alarmpie.component.html',
  styleUrls: ['./alarmpie.component.scss'],
  providers: [DatePipe],
})
export class AlarmpieComponent {

  DTSlist:DTS[]=[]
  Channellist:Channel[]=[]
  Zonelist:Zone[]=[]
  deviceId: any;
  dtsName: any;
  channelid: any;
  channelName: any;
  ZoneId:any
  ZoneName:any;
 maxDate:Date;
 defaultDate:Date;
 defaultEnd:Date;
 FromDate :Date;
 selectedDate:any;
 endDate:Date;
 selectedEnddate:any;
 chart:any;
 private myChart :Chart |null=null
 totalAlarms:any
 maxtempcount:any
 prealarmcount: any
 ratealarmcount:any;
 deviationalarmcount:any
 fibrebreakalarmcount:any
 mintempcount:any
 sidebarOpen: boolean = true;
 socket:any
 selectedcameraid: any;
  isPopupOpen = false;
  validationError:any;
fromDate: any;
  constructor(private readonly sharedservice:SharedService,
    private reportservice:ReportsService,
    private readonly socketService:SocketService,
    public dialog:MatDialog,
    private datePipe:DatePipe){
    this.maxDate = new Date();
    this.defaultDate = new Date();
    this.defaultEnd = new Date();
    this.FromDate = this.defaultDate;
    this.endDate = this.defaultEnd;
  }
ngOnInit(){
  this.getDTSlist();
     this.getLiveStream()

  this.selectedDate = this.datePipe.transform(this.defaultDate,'yyyy-MM-dd')!;
  this.selectedEnddate = this.datePipe.transform(this.defaultEnd,'yyyy-MM-dd')!;
 
}
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}

  getDTSlist(){
  this.sharedservice.getDTSlist().subscribe((response:any)=>{
    this.DTSlist = response.data
    if(this.DTSlist.length>0){
      const defaultDTS = this.DTSlist[0]
      this.selectDTS(defaultDTS)
    } 
  })
  }

  selectDTS(element:any){
    this.deviceId = element.id
    this.dtsName = element.dtsName
    this.getChannellist();
    this.renderPieChart();
  }

  getChannellist(){
    let payload ={
       "deviceId":this.deviceId
    }
  this.sharedservice.getChannellist(payload).subscribe((response:any)=>{
    this.Channellist= response.data
    console.log(this.Channellist);
    
  })
  }
  selectChannel(element:any){
    this.channelid = element.id
    this.channelName = element.channelName
    this.getZonelist();
  }

  getZonelist(){
    let payload ={
      channelId:this.channelid
    }
    this.reportservice.getZoneURL(payload).subscribe((response:any)=>{
      this.Zonelist = response.data
     
    })
  }
selectZone(element:any){
  this.ZoneId = element.id
  this.ZoneName = element.zoneName
  console.log(element);
  this.OnSubmit();
}

OnDateChange(event:any){
  this.fromDate  = event.value
  this.selectedDate = this.datePipe.transform(this.fromDate ,'yyyy-MM-dd')!;
    this.validationError = '';

  if (this.endDate && this.endDate < this.fromDate) {
  this.validationError = 'From Date cannot be greater than To Date';
  return;
}
}

OnEndDateChange(event:any){
  this.endDate = event.value
  this.selectedEnddate = this.datePipe.transform(this.endDate,'yyyy-MM-dd');
  
  
}


OnSubmit(){  
 this.validationError = '';

  if (this.fromDate && this.endDate && this.fromDate > this.endDate) {
    this.validationError = 'From Date cannot be greater than To Date';
    return;
  }
this.renderPieChart();
this.renderPieChart();
}


noDataAvailable:boolean = false;
renderPieChart(): void {
  if (this.myChart) {
    this.myChart.destroy();
  }
  let payload = {
    "deviceId": this.deviceId,
    "channelId": this.channelid,
    "zoneId": this.ZoneId,
    "FromDate": this.selectedDate,
    "ToDate": this.selectedEnddate
  }

  this.reportservice.getAlarmPie(payload).subscribe((response: any) => 
    {
    if(response && response.data && response.data.percentages && Object.keys(response.data.percentages).length > 0){
      console.log(response.data);
      this.totalAlarms= response.data.totalAlarms
      this.maxtempcount= response.data.maxtempcount
      this.prealarmcount = response.data.prealarmcount
      this.ratealarmcount = response.data.ratealarmcount
      this.deviationalarmcount = response.data.deviationalarmcount
      this.fibrebreakalarmcount = response.data.fibreBreakcount
      this.mintempcount = response.data.minimumtempcount
      const ctx = document.getElementById('barChart') as HTMLCanvasElement;
  
      const percentages = response.data.percentages;
      const percentageValues = Object.values(percentages).map((percentage: any) => {
        return parseFloat(percentage.replace('%', '')); 
      });
      const NameAlarm = Object.keys(percentages).map(key=>key.charAt(0).toUpperCase()+ key.slice(1));
  
  

      if (this.chart) {
        this.chart.destroy();
      }
  
     this.chart = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: NameAlarm,
          datasets: [
            {
              label: ' Alarms percentage',
              data: percentageValues,
              backgroundColor: ['red', 'lightgrey','blue','orange','rgba(255, 0, 0, 0.463)'], 
              borderColor: 'white',
              borderWidth: 1,
            },
          ]
        },
        options: {
          plugins: {
            title: {
              display: true,
              text: 'Alarms',
              color: 'black',
              font: { size: 18 }
            }
          }
        }
      });
      this.noDataAvailable=false
    }
    else{
      this.noDataAvailable = true
    }
  
  }
);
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

export interface  DTS{
  id:any;
  dtsName:string;
  channelCount:number
}

export interface Channel {
  channelid:any;
  channelName:string
}

export interface Zone{
  zoneid:any
  zoneName:any
}
