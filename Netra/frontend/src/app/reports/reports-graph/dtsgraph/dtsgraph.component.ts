import { Component, ElementRef, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import Chart from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-dtsgraph',
  templateUrl: './dtsgraph.component.html',
  styleUrls: ['./dtsgraph.component.scss']
})
export class DTSgraphComponent {
  reportstab: string = 'DTS Reports';
  reportChecked=true
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

 private myChart :Chart |null=null
  constructor(private reportservice:ReportsService,
    private readonly socketService:SocketService,
    public dialog:MatDialog,

  ){}
 

  ngOnInit(){
    this.renderBarChart();
       this.getLiveStream()

  }

  


  onSidebarToggled(isOpen: boolean) {
     this.sidebarOpen = isOpen;
   }
  renderBarChart(): void {
    if(this.myChart){
      this.myChart.destroy();
    }

    this.reportservice.getdata().subscribe((response:any)=>{
      console.log(response);
      const ctx = document.getElementById('barChart') as HTMLCanvasElement;

      const dtsNames = response.data.map((d:any)=>d.dtsName);
      const channelCounts = response.data.map((d:any)=>d.channelCount);
      const totalzoneCounts = response.data.map((d:any)=>d.zoneCount);
      const totalsubzoneCounts = response.data.map((d:any)=>d.subzoneCount)

      
      new Chart(ctx,
        {
         type: 'bar',
         data: {
           labels: dtsNames,
           datasets: [
           {
             label: ' Channel Count ',
             data: channelCounts,
             backgroundColor: 'orange',
             borderColor: 'orange',
             borderWidth: 1,
           },
           {
             label: ' Zone Count ',
             data: totalzoneCounts,
             backgroundColor: 'lightgrey',
             borderColor: 'lightgrey',
             borderWidth: 1
           },
           {
            label: ' Sub Zone Count ',
            data:  totalsubzoneCounts,
            backgroundColor: 'lightblue',
            borderColor: 'lightblue',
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
                 text:"Count",
                 color:'black',
                 font:{size:16,weight:'bold'}
               },
               ticks:{
                stepSize:1
               }
             },
             x:{
               title:{
                 display:true,
                 text:"DTS",
                 color:'black',
                 font:{size:16,weight:'bold'}
               } 
             }
            
           },
           plugins:{
             title:{
               display:true,
               text:'DTS Data',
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
