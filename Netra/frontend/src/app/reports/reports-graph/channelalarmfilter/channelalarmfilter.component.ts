import { Component } from '@angular/core';
import { tick } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import Chart, { Ticks } from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-channelalarmfilter',
  templateUrl: './channelalarmfilter.component.html',
  styleUrls: ['./channelalarmfilter.component.scss']
})
export class ChannelalarmfilterComponent {
  private myChart:Chart |null =null
reportChecked=true
reportstab: string = 'Channel Reports';
DTSlist :DTS[]=[];
deviceId:any;
dtsName:any
channelId:any
channelName:any
sidebarOpen: boolean = true;
socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor(private readonly sharedservice:SharedService,private reportservice:ReportsService,
  private readonly socketService:SocketService,
  public dialog:MatDialog,
){

}

ngOnInit(){
  this.getDTSlist();
     this.getLiveStream()

}
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
getDTSlist(){
  this.sharedservice.getDTSlist().subscribe((response:any)=>{
this.DTSlist = response.data
console.log(this.DTSlist);
if(this.DTSlist.length>0){
  const defaultDTS = this.DTSlist[0];
  this.selectDTS(defaultDTS)
}
  })
}
selectDTS(element:any){
  this.deviceId = element.id
  this.dtsName = element.dtsName
    console.log(element);
    this.updateAlarmChart();
}
updateAlarmChart(){
  if(this.myChart){
    this.myChart.destroy();
  }
  this.AlarmChart();
}

AlarmChart(): void {
  if(this.myChart){
    this.myChart.destroy();
  }
 
    let payload = {
      "deviceId":this.deviceId
    }
    console.log(payload);
    
    this.reportservice.getchannelalarm(payload).subscribe((response:any)=>{
      console.log(response);
      const channelName = response.data.map((d:any)=>d.channelName)
      const MaxtempAlarms= response.data.map((d:any)=>d['Maximum Temperature Alarm'])
      const mintempAlarms = response.data.map((d:any)=>d['Minimum Temperature Alarm'])
      const fibrebreakAlarms = response.data.map((d:any)=>d['Fibre Break'])

      const deviationAlarms= response.data.map((d:any)=>d['Deviation Alarm'])
      const rateAlarms= response.data.map((d:any)=>d['Rate of Rise'])
      const PreAlarms= response.data.map((d:any)=>d['Pre Alarm'])

      const ctx = document.getElementById('barChart') as HTMLCanvasElement;

  
    this.myChart=  new Chart(ctx, {
           type: 'bar',
           data: {
             labels: channelName,
             datasets: [
             {
               label: ' Max Temperature ',
               data: MaxtempAlarms,
               backgroundColor: 'Red',
               borderColor: 'Red',
               borderWidth: 1
             },
             {
              label: ' Minimum Temperature ',
              data: mintempAlarms,
              backgroundColor: 'lightgreen',
              borderColor: 'lightgreen',
              borderWidth: 1
            },
            {
              label: ' Fiber Break Alarms ',
              data: fibrebreakAlarms,
              backgroundColor: 'rgba(255, 0, 0, 0.463)',
              borderColor: 'rgba(255, 0, 0, 0.463)',
              borderWidth: 1
            },
            {
              label: ' Deviation ',
              data: deviationAlarms,
              backgroundColor: 'lightblue',
              borderColor: 'lightblue',
              borderWidth: 1
            },
             {
               label: ' Rate Alarms ',
               data: rateAlarms,
               backgroundColor: 'grey',
               borderColor: 'grey',
               borderWidth: 1
             },
             {
               label: ' Pre Alarm ',
               data: PreAlarms,
               backgroundColor: 'Orange',
               borderColor: 'Orange',
               borderWidth: 1
             },
            
           
           ]
           },
           options: {
             scales: {
               y: {
                type:'linear',
                 beginAtZero: true,
                 title:{
                   display:true,
                   text:"Number of Alarms",
                   color:'black',
                   font:{size:16,weight:'bold'}
                 },
                 ticks:{
                  stepSize:1,
                 }
               },
             
               x:{
                 title:{
                   display:true,
                   text:"Channel",
                   color:'black',
                   font:{size:16,weight:'bold'}
                 } 
               }
              
             },
             plugins:{
               title:{
                 display:true,
                 text:'Alarm Type',
                 color:'black',
                 font:{size:18}
               },
             }
           },
          
         });
       })
       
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

 
  

export interface DTS {
  id:any;
  dtsName:string;
  channelCount:number
}
