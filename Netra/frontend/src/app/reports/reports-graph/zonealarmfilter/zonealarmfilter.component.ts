import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import Chart from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-zonealarmfilter',
  templateUrl: './zonealarmfilter.component.html',
  styleUrls: ['./zonealarmfilter.component.scss']
})
export class ZonealarmfilterComponent {
  private myChart:Chart |null =null
  reportChecked= true
  reportstab :string = 'Zone Reports'
  DTSlist :DTS[]=[]
  deviceId:any;
  dtsName:any
  Channellist:Channel[]=[]
  channelid:any;
  channelName:any
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;


constructor(private readonly sharedservice:SharedService,private reportservice: ReportsService,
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
    this.DTSlist=response.data
    if(this.DTSlist.length >0){
      const defaultDTS = this.DTSlist[0];
      this.selectDTS(defaultDTS)
    }
  })
}

selectDTS(element:any){
     this.deviceId = element.id
     this.dtsName = element.dtsName
     console.log(element);  
     this.getChannellist();
}

getChannellist(){
  let payload ={
     "deviceId":this.deviceId
  }
this.sharedservice.getChannellist(payload).subscribe((response:any)=>{
  
  this.Channellist= response.data
  console.log(this.Channellist);
  if(this.Channellist.length >0){
    const defaultChannel = this.Channellist[0];
    this.selectChannel(defaultChannel)
  }
})
}

selectChannel(element:any){
this.channelid = element.id
this.channelName = element.channelName
console.log(element);
this.zoneChart();

}

zoneChart(): void {
  if(this.myChart){
    this.myChart.destroy();
  }
 
    let payload = {
      "channelId":this.channelid
    }
    console.log(payload);
    
    this.reportservice.getzonealarm(payload).subscribe((response:any)=>{
      console.log(response);
      const zoneName = response.data.map((d:any)=>d.zoneName)
      const MaxtempAlarms= response.data.map((d:any)=>d['Maximum Temperature Alarm'])
      const minTempAlarms = response.data.map((d:any)=>d['Minimum Temperature Alarm'])

      const deviationAlarms= response.data.map((d:any)=>d['Deviation Alarm'])
      const rateAlarms= response.data.map((d:any)=>d['Rate of Rise'])
      const PreAlarms= response.data.map((d:any)=>d['Pre Alarm'])

      const ctx = document.getElementById('barChart') as HTMLCanvasElement;

   
 
 
 
  this.myChart=    new Chart(ctx, {
           type: 'bar',
           data: {
             labels: zoneName,
             datasets: 
             [
              {
                label: ' Maximum Temperature ',
                data: MaxtempAlarms,
                backgroundColor: 'Red',
                borderColor: 'Red',
                borderWidth: 1
              },
              {
                label: ' Minimum Temperature',
                data:minTempAlarms,
                backgroundColor: 'lightgreen',
                borderColor: 'lightgreen',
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
                   text:"Zone",
                   color:'black',
                   font:{size:16,weight:'bold'}
                 } 
               }
              
             },
             plugins:{
               title:{
                 display:true,
                 text:'Zone Alarm Type',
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

export interface Channel{
  channelid:any;
  channelName:string
}
