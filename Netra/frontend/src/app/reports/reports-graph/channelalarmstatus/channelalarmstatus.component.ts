import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import Chart from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-channelalarmstatus',
  templateUrl: './channelalarmstatus.component.html',
  styleUrls: ['./channelalarmstatus.component.scss']
})
export class ChannelalarmstatusComponent {
  reportstab: string = 'DTS Reports';
  reportChecked=true
  private myChart:Chart |null =null
  DTSlist :DTS[]=[];
deviceId:any;
dtsName:any
channelId:any
channelName:any
sidebarOpen: boolean = true;
socket:any
  selectedcameraid: any;
  isPopupOpen = false;


constructor(private sharedservcie:SharedService,
  private readonly socketService:SocketService,
  public dialog:MatDialog,
private reportservice:ReportsService){}

ngOnInit(){
  this.getDTSlist();
     this.getLiveStream()

}
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
getDTSlist(){
  this.sharedservcie.getDTSlist().subscribe((response:any)=>{
    this.DTSlist = response.data
if(this.DTSlist.length>0){
  const defaultDTS = this.DTSlist[0];
  this.selectDTS(defaultDTS)
}
  })
}

selectDTS(element:any){
  this.deviceId = element.id
  this.dtsName = element.dtsName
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
    
    this.reportservice.getchannelalarmstatus(payload).subscribe((response:any)=>{
      console.log(response);
      const channelName = response.data.map((d:any)=>d.channelName)
      const pending= response.data.map((d:any)=>d.Pending)
      const acknowlegde= response.data.map((d:any)=>d.Acknowledge)
      const reset= response.data.map((d:any)=>d.Reset)
      const escalate= response.data.map((d:any)=>d.Escalate)

      const ctx = document.getElementById('barChart') as HTMLCanvasElement;

   
 
 
 
    this.myChart=  new Chart(ctx, {
           type: 'bar',
           data: {
             labels: channelName,
             datasets: [{
               label: ' Pending',
               data: pending,
               backgroundColor: 'grey',
               borderColor: 'grey',
               borderWidth: 1
             },
            
             {
               label: ' Acknowledge',
               data: acknowlegde,
               backgroundColor: 'lightblue',
               borderColor: 'lightblue',
               borderWidth: 1
             },
             {
               label: ' Reset',
               data: reset,
               backgroundColor: 'lightgrey',
               borderColor: 'lightgrey',
               borderWidth: 1
             }
           ]
           },
           options: {
             scales: {
               y: {
                 beginAtZero: true,
                 title:{
                   display:true,
                   text:"Number of Alarm Status",
                   color:'black',
                   font:{size:16,weight:'bold'}
                 },
                 ticks:{
                  stepSize:2,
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
                 text:'Alarm Status',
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

export interface DTS{
  id:any;
  dtsName:string;
  channelCount:number
}