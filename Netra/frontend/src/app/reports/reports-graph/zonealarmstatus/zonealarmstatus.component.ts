import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import Chart from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-zonealarmstatus',
  templateUrl: './zonealarmstatus.component.html',
  styleUrls: ['./zonealarmstatus.component.scss']
})
export class ZonealarmstatusComponent {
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


  constructor(private readonly sharedservice: SharedService,
    private readonly socketService:SocketService,
    public dialog:MatDialog,private reportservice:ReportsService){}
  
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
      if(this.DTSlist.length>0){
        const defaultDTS = this.DTSlist[0]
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
      
      this.reportservice.getzonealarmstatus(payload).subscribe((response:any)=>{
        console.log(response);
        const zoneName = response.data.map((d:any)=>d.zoneName)
        const pending= response.data.map((d:any)=>d.Pending)
        const acknowledge= response.data.map((d:any)=>d.Acknowledge)
        const reset= response.data.map((d:any)=>d.Reset)
  
        const ctx = document.getElementById('barChart') as HTMLCanvasElement;
  
     
   
   
   
    this.myChart=    new Chart(ctx, {
             type: 'bar',
             data: {
               labels: zoneName,
               datasets: [{
                 label: ' Pending',
                 data: pending,
                 backgroundColor: 'grey',
                 borderColor: 'grey',
                 borderWidth: 1
               },
             
               {
                 label: ' Acknowledge',
                 data: acknowledge,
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
                     text:"Zone",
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

export interface Channel{
  channelid:any;
  channelName:string
}