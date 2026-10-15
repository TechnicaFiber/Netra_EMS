import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { SocketService } from 'src/app/Service/socket.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { sensorData } from '../smokesensor/smokesensor.component';
import { UpdateHooterComponent } from '../update-hooter/update-hooter.component';

@Component({
  selector: 'app-hooter',
  templateUrl: './hooter.component.html',
  styleUrls: ['./hooter.component.scss']
})
export class HooterComponent implements OnInit {
  displayedColumns: string[] = ['name', 'ipAddress', 'dts','smokesensor', 'humiditysensor', 'action'];
  currentTab: string = 'Hooter';
  SensorChecked:boolean=true; 
  hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Hooter"
  dataSource: any;
  tableData!:sensorData[] 
  
    sidebarOpen: boolean = true;
constructor(public dialog:MatDialog, private readonly socketService:SocketService,
  private sensorservice:SensorService){}
  ngOnInit(){
    this.getHooterlist();
  }
onSidebarToggled(isOpen: boolean) {
  this.sidebarOpen = isOpen;
}
getHooterlist() {
  this.sensorservice.gethooterlist().subscribe((response: any) => {
    this.isLoading = false;

    if (response.data && response.data.length > 0) {

      this.dataSource = response.data.map((item: any) => {

        const hasSmoke = item.HooterMappings?.some((m: any) => m.SmokeSensor);

        const hasHumidity = item.HooterMappings?.some((m: any) => m.HumiditySensor);

        const hasDts = item.HooterMappings?.some((m: any) =>
          m.Dt ||
          m.Channel?.Dt ||
          m.Zone?.Channel?.Dt
        );

        return {
          ...item,
          smokeSensor: hasSmoke ? 'Yes' : 'No',
          humiditySensor: hasHumidity ? 'Yes' : 'No',
          dts: hasDts ? 'Yes' : 'No'
        };

      });

      this.hasData = true;
    }
    else {
      this.hasData = false;
    }
  });
}
addHooter(updateType:any,i:any){
  const dialogRef = this.dialog.open(UpdateHooterComponent, {
   width: '600px',
  maxWidth: '95vw',
  maxHeight: '90vh',
  data:{
  type:updateType,
  
  },
    disableClose: true

  })
  dialogRef.componentInstance.saveClicked.subscribe((result) => {
      this.getHooterlist();
});
}

updateHooter(updateType:any,i:any){
 const dialogRef = this.dialog.open(UpdateHooterComponent, {
   width: '600px',
  maxWidth: '95vw',
  maxHeight: '90vh',
  data:{
  type:updateType,
  data:i
  
  },
    disableClose: true

  })
    dialogRef.componentInstance.saveClicked.subscribe((result) => {
      this.getHooterlist();
});
}
  onDeleteClick(i:any){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete this Hooter?',
        heading:'Delete Hooter'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
        this.onDelete(i);
        this.getHooterlist();
      }
    });
  }
  onDelete(element:any){
  this.sensorservice.deleteHooter({ id: element.id }).subscribe((response:any)=>{
  this.setResponseStatusMessage(response);
   this.getHooterlist();
  } ,
  (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg: error.message,
            },
            disableClose: true,
          });
        }
)
  }
  
  setResponseStatusMessage(response: any) {
    if (response.message) {
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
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
}
