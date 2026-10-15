import { ChangeDetectorRef, Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-edit-sensor',
  templateUrl: './edit-sensor.component.html',
  styleUrls: ['./edit-sensor.component.scss']
})
export class EditSensorComponent {
  @Output() saveClicked = new EventEmitter<any>();
  sensornameInput:any=''
  ipAddress:any=''
  port:any=''
  temperatureThreshold:any=''
  humidityThreshold:any=''
  tempcompview:string=''
 humiditycompview:string=''
 temperatureCompare:string='';
humidityCompare:string=''
isIpValid: boolean = true;
dropdownOptions: { display: string, value: string }[] = [
  {
      "display": ">",
      "value": "gt"
  },
  {
      "display": "<",
      "value": "lt"
  },
  {
      "display": "<=",
      "value": "lte"
  },
  {
      "display": ">=",
      "value": "gte"
  }
];
 
  constructor(@Inject(MAT_DIALOG_DATA)public data:any,
   public dialog:MatDialog, private sensorservice:SensorService,private cdr:ChangeDetectorRef){}

  ngOnInit(){
    console.log(this.data.type);
    console.log(this.data.editData);
    
    this.sensornameInput = this.data.editData.name
    switch (this.data.editData.temperatureCompare) {
      case 'lt':
        this.tempcompview = '<';
        break;
      case 'gt':
        this.tempcompview = '>';
        break;
      case 'lte':
        this.tempcompview = '<=';
        break;
      case 'gte':
        this.tempcompview = '>=';
        break;
      default:
        this.tempcompview = 'Select Operator';
    }
    switch (this.data.editData.humidityCompare) {
      case 'lt':
        this.humiditycompview = '<';
        break;
      case 'gt':
        this.humiditycompview = '>';
        break;
      case 'lte':
        this.humiditycompview = '<=';
        break;
      case 'gte':
        this.humiditycompview = '>=';
        break;
      default:
        this.humiditycompview = '';
    }
    this.cdr.detectChanges();
  }

  selecttemperature(operator: any) {
    this.temperatureCompare = operator.value;
    this.tempcompview = operator.display
    console.log(this.temperatureCompare);
    this.cdr.detectChanges();
  }
  selecthumdity(operator: any) {
    this.humidityCompare = operator.value
    this.humiditycompview = operator.display
    this.cdr.detectChanges();
  }

  validateIpAddress(){
    const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    this.isIpValid = ipRegex.test(this.data.editData.ip.trim()); 
  }
  
  validatePort(){
    return this.data.editData.port !== null && this.data.editData.port >= 1 && this.data.editData.port <= 65535;
  }

  savebtn(){
   this.dialog.closeAll();
  

  if(this.data.type =='humidity'){
  
    let payload ={
      "id": this.data.editData.id,
      "name": this.data.editData.name,
      "ip": this.data.editData.ip,
      "port": this.data.editData.port,
      "temperatureThreshold": this.data.editData.temperatureThreshold,
      "humidityThreshold": this.data.editData.humidityThreshold ,
      "temperatureCompare":this.temperatureCompare|| this.data.editData.temperatureCompare,
      "humidityCompare":this.humidityCompare || this.data.editData.humidityCompare
    }

        console.log(payload);
        this.sensorservice.getedithumditylist(payload).subscribe((response:any)=>{
          console.log(response);
          this.setResponseStatusMessage(response)
        })
      }

      if(this.data.type =='smoke'){
        let payload ={
          "id": this.data.editData.id,
          "name": this.data.editData.name,
          "ip": this.data.editData.ip,
          "port": this.data.editData.port,
        }
        console.log(payload);
        this.sensorservice.geteditsmokesensorlist(payload).subscribe((response:any)=>{
          console.log(response);
          this.setResponseStatusMessage(response)
        })
        
      }

      if(this.data.type =='camera'){
        let payload ={
          "id": this.data.editData.id,
          "name": this.data.editData.name,
          "ip": this.data.editData.ip,
          "port": this.data.editData.port,
          "username":this.data.editData.username,
          "password":this.data.editData.password,
          "ptz":this.data.editData.ptz,
          "type":this.data.editData.type,
          "channel": this.data.editData.channel,
          "zoom": this.data.editData.zoom
        }
        console.log(payload);
        this.sensorservice.geteditcameralist(payload).subscribe((response:any)=>{
          console.log(response);
          this.setResponseStatusMessage(response)
        })
        
      }
  }

  
  restrictIpInput(event: KeyboardEvent) {
    const allowedChars = /[0-9.]/;
    const inputChar = String.fromCharCode(event.keyCode);
    if (!allowedChars.test(inputChar)) {
      event.preventDefault();
    }
  }

  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
      this.saveClicked.emit();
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
