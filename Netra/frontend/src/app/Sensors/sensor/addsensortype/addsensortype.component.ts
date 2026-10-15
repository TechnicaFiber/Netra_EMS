import { ChangeDetectorRef, Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';


@Component({
  selector: 'app-addsensortype',
  templateUrl: './addsensortype.component.html',
  styleUrls: ['./addsensortype.component.scss']
})
export class AddsensortypeComponent implements OnInit{


@Output() saveClicked = new EventEmitter<any>();
sensorForm:any;

sensornameInput :string=''
ipAddress: string = ''; 
port: any ='' ; 
temperatureThreshold: string = ''; 
humidityThreshold: string = '';
tempcompview:string=''
humiditycompview:string=''
isIpValid: boolean = true;
isEdit:boolean=false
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
temperatureCompare:string='';
humidityCompare:string=''
constructor(public dialog:MatDialog, private sensorservice:SensorService,private cdr:ChangeDetectorRef,
  private readonly fb: FormBuilder,    @Inject(MAT_DIALOG_DATA) public data: any,

  
){}
ngOnInit() {
  console.log(this.data)
  this.sensorForm = new FormGroup({
    sensorName: new FormControl('', [Validators.required]),
    ipAddress: new FormControl('', [Validators.required, this.validateIpAddress]),
    port: new FormControl('', [Validators.required, Validators.min(1), Validators.max(65535)]),
    tempUnit: new FormControl('', Validators.required),
    temperatureThreshold: new FormControl('', Validators.required),
    humidityUnit: new FormControl('', Validators.required),
    humidityThreshold: new FormControl('', Validators.required),
  });
  if (this.data.type === 'edit') {
    this.populateFormForEdit(this.data.editData);
  }
  this.isEdit = this.data.type == 'edit';

}
populateFormForEdit(editData: any) {
  this.sensorForm.patchValue({
    sensorName: editData.name,
    ipAddress: editData.ip,
    port: editData.port,
    temperatureThreshold: editData.temperatureThreshold,
    humidityThreshold: editData.humidityThreshold,
    tempUnit: editData.temperatureCompare,
    humidityUnit: editData.humidityCompare
  });

  this.tempcompview = this.getComparisonOperatorDisplay(editData.temperatureCompare);
  this.humiditycompview = this.getComparisonOperatorDisplay(editData.humidityCompare);
}
getComparisonOperatorDisplay(value: string): string {
  const operator = this.dropdownOptions.find(option => option.value === value);
  return operator ? operator.display : '';
}

  selecttemperature(operator: any) {
  this.temperatureCompare = operator.value 
  this.tempcompview = operator.display
  console.log(this.temperatureCompare);
  
  this.cdr.detectChanges();
}
selecthumdity(operator: any) {
  this.humidityCompare = operator.value
  this.humiditycompview = operator.display
  this.cdr.detectChanges();
}
restrictIpInput(event: KeyboardEvent) {
  const allowedChars = /[0-9.]/;
  const inputChar = String.fromCharCode(event.keyCode);
  if (!allowedChars.test(inputChar)) {
    event.preventDefault();
  }
}


validateIpAddress(control: FormControl) {
  if (!control.value) {
    return null; 
  }
  const ipPattern =
/^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipPattern.test(control.value) ? null : { invalidIp: true };
}
validatePort(){
  return this.port !== null && this.port >= 1 && this.port <= 65535;
}



savebtn(){
  this.sensorForm.markAllAsTouched();
  if (this.sensorForm.invalid) {
    console.warn("Form is invalid");
    return;
  }

  let payload = {
    "name": this.sensorForm.get('sensorName')?.value,
    "ip": this.sensorForm.get('ipAddress')?.value,
    "port": this.sensorForm.get('port')?.value,
    "temperatureThreshold": this.sensorForm.get('temperatureThreshold')?.value,
    "humidityThreshold": this.sensorForm.get('humidityThreshold')?.value,
    "temperatureCompare": this.sensorForm.get('tempUnit')?.value,
    "humidityCompare": this.sensorForm.get('humidityUnit')?.value,
    "id":this.isEdit? this.data.editData.id:null
  };
 
  console.log(payload);

  
  if(this.data.type==='edit'){
    this.sensorservice.getedithumditylist(payload).subscribe((response:any)=>{
      console.log(response);
      this.setResponseStatusMessage(response)
    }
  , (error) => {
    this.dialog.open(FailurestatusComponent, {
      width: '30%',
      data: {
        flag: true,
        msg:   error.message
      },
      disableClose: true
    });
  } )
  }
  else{
    this.sensorservice.getaddhumidity(payload).subscribe((response:any)=>{
      console.log(response);
      this.setResponseStatusMessage(response)
    },
    (error) => {
      this.dialog.open(FailurestatusComponent, {
        width: '30%',
        data: {
          flag: true,
          msg:   error.message
        },
        disableClose: true
      });
    } )
  }
}


setResponseStatusMessage(response:any){
if(response.success){
  this.dialog.open(SuccessstatusComponent,{
    width:'25%',
    data: {
      flag: true,
      msg: response.message
    },
    disableClose: true
  });
  this.saveClicked.emit()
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
