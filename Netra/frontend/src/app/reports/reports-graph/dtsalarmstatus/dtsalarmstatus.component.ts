import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import Chart from 'chart.js/auto';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { ReportsService } from 'src/app/Service/reports.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-dtsalarmstatus',
  templateUrl: './dtsalarmstatus.component.html',
  styleUrls: ['./dtsalarmstatus.component.scss']
})
export class DtsalarmstatusComponent {
  reportstab: string = 'DTS Reports';
  reportChecked=true
  private myChart :Chart |null=null
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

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

    this.reportservice.getdtsalarm().subscribe((response:any)=>{
      console.log(response);
      const ctx = document.getElementById('barChart') as HTMLCanvasElement;

      const dtsNames = response.data.map((d:any)=>d.dtsName);
      const acknowledge = response.data.map((d:any)=>d.Acknowledge);

      const pending = response.data.map((d:any)=>d.Pending);
      const reset = response.data.map((d:any)=>d.Reset);


      
      new Chart(ctx,
        {
         type: 'bar',
         data: {
           labels: dtsNames,
           datasets: [
           {
             label: ' Pending ',
             data: pending,
             backgroundColor: 'grey',
             borderColor: 'grey',
             borderWidth: 1,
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
