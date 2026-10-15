import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { VendorConfigurationService } from 'src/app/Service/vendor-configuration.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

function ipValidator(control: any) {
  const ipRegex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipRegex.test(control.value) ? null : { invalidIP: true };
}

@Component({
  selector: 'app-add-panel',
  templateUrl: './add-panel.component.html',
  styleUrls: ['./add-panel.component.scss']
})

export class AddPanelComponent {
  @Output() saveClicked = new EventEmitter<any>();
  firstFormGroup!:FormGroup;
  isPanelSelected:boolean=false;
  isSensorSelected:boolean=false;
  panelData:any;
  panelId:any;
  confirmedData:any={}
  confirmsensorData:any
  selectedType:string=''
  totalloops:number=0
  myForm: FormGroup;
  vendors: any[] = [];
  filteredModels: string[] = [];
  
  selectedVendor: string = '';
  selectedModel: string = '';
  vendorNames: string[] = [];


  constructor(private formBuilder:FormBuilder,@Inject(MAT_DIALOG_DATA) public data:any,
  private sensorservice:SensorService,public dialog:MatDialog,
private vendorService:VendorConfigurationService){   
    this.myForm = this.formBuilder.group({
      vendorName: [''],
      modelNum: ['']
    });
  }

  ngOnInit() {
    this.getVendors();
  
    if (this.data.message === 'Adding') {
      this.firstFormGroup = this.formBuilder.group({
        name: [''],
        vendorName: [''],
        model: [''],
        slaveId: [''],
        totalloopcard: [],
        ipAddress: [''],
        port: ['', [Validators.required, Validators.min(1), Validators.max(65535)]]
      });
    }
  }
  
  getVendors() {
    this.vendorService.listVendor().subscribe((response: any) => {
      if (response?.data) {
        this.vendors = response.data;
        this.vendorNames = [...new Set(this.vendors.map(v => v.vendorName))];
      }
    });
  }
  onVendorChange() {
    const selectedVendor = this.firstFormGroup.get('vendorName')?.value;
  
    this.filteredModels = this.vendors
      .filter(v => v.vendorName === selectedVendor)
      .map(v => v.model);
  
    this.firstFormGroup.get('model')?.setValue('');
  }
  
  

  onModelChange(event: any) {
    this.selectedModel = event.target.value;
  }



  selectPanel(){
    this.isPanelSelected= true
    this.isSensorSelected=false
  this.selectedType ='Panel'
  this.firstFormGroup.get('name')?.setValidators(Validators.required);
  this.firstFormGroup.get('slaveId')?.setValidators(Validators.required);
  this.firstFormGroup.get('totalloopcard')?.setValidators([Validators.required, Validators.min(1), Validators.max(4)]);
  this.firstFormGroup.get('model')?.setValidators([Validators.required]);
  this.firstFormGroup.get('vendorName')?.setValidators([Validators.required]);

  this.firstFormGroup.get('ipAddress')?.setValidators([Validators.required,ipValidator]);
  this.firstFormGroup.get('port')?.setValidators([Validators.required,Validators.min(1),Validators.max(65535)]);
  this.firstFormGroup.updateValueAndValidity(); 
  }

  selectSensor(){
    this.isPanelSelected=false;
    this.isSensorSelected=true
    this.selectedType='Sensor'
    this.firstFormGroup.get('ipAddress')?.setValidators([Validators.required,ipValidator]);
    this.firstFormGroup.get('port')?.setValidators([Validators.required,Validators.min(1),Validators.max(65535)]);
    this.firstFormGroup.updateValueAndValidity(); 
   
  }

  onNextClick(stepper:any){
    if(this.firstFormGroup.valid){
      this.panelData = {...this.firstFormGroup.value,typeofSensor:this.selectedType};
      console.log(this.panelData);
      stepper.next();
    }
    else{
      console.log("Form is Invalid");  
    }
  }


  onSaveButtonClick(stepper:any){
    this.firstFormGroup.markAllAsTouched();

   
    for (const controlName in this.firstFormGroup.controls) {
      const control = this.firstFormGroup.get(controlName);
      if (control?.invalid) {
          console.log(`${controlName} errors: `, control.errors);
      }
  }
    
    if(this.data.message==='Adding'){
      if(this.isSensorSelected  && this.firstFormGroup.valid){
        this.panelData = {
          ip: this.firstFormGroup.value.ipAddress,
          port: this.firstFormGroup.value.port,
          typeofSensor: this.selectedType
        };
        console.log(this.panelData);
      }
      else if(this.isPanelSelected && this.firstFormGroup.valid){
const selectedVendor = this.firstFormGroup.value.vendorName;
const selectedModel = this.firstFormGroup.value.model;

const selectedVendorObj = this.vendors.find(v => 
  v.vendorName === selectedVendor && v.model === selectedModel
);

this.panelData = {
  name: this.firstFormGroup.value.name,
  slaveId: this.firstFormGroup.value.slaveId,
  totalloopcard: this.firstFormGroup.value.totalloopcard,
  ipAddress: this.firstFormGroup.value.ipAddress,
  port: this.firstFormGroup.value.port,
  vendorId: selectedVendorObj.id   
};

        console.log(this.panelData);
this.sensorservice.addSmokePanel(this.panelData).subscribe((response:any)=>{
  console.log(response);
  if(response.success){
    this.panelId = response.PanelId
    this.panelData = {
      ...this.panelData,
      panelId: this.panelId
    };
    console.log(this.panelData);
    this.setResponseStatusMessage(response);
    stepper.next();

  }
},
(error) => {
  this.dialog.open(FailurestatusComponent, {
    width: '25%',
    data: {
      flag: true,
      msg:  error.message
    },
    disableClose: true
  });
})
      }
      else{
        console.log("Form is Invalid");
        this.firstFormGroup.markAllAsTouched();
      }
    }
  }

  onAddDeviceConfirm(data:any){
      this.confirmedData = data;
      console.log(this.confirmedData,this.panelData);
      let transformedData;
      if(this.panelData?.typeofSensor==='Sensor')
      {
        
      }
      else{
        transformedData = {
            id: 10, 
            slaveid: this.panelData.slaveId,
            ip: this.panelData.ip,
            port: parseInt(this.panelData.port, 10), 
            name: this.panelData.panelName,
            loopcards: 4, 
            type: this.panelData.typeofSensor,
            sensors: this.confirmedData.map((sensor: any, index: number) => ({
              id: index + 1, 
              name: sensor.name,
              subSensors: sensor.subsensors.map((subSensor: any) => ({
                Deviceid: Math.floor(Math.random() * 100), 
                name: subSensor.name, 
                loopnumber: parseInt(subSensor.selectedloop, 10) 
              }))
            }))
          };
          console.log(transformedData);
    }
   
  
  }

  handleSensorData(data: any) {
    this.confirmsensorData = data;
    console.log('Confirmed Sensor Data:', this.confirmsensorData);
 if(this.confirmsensorData){
    this.dialog.open(SuccessstatusComponent,{
      width:'25%',
      data: {
        flag: true,
        msg: "Sensor Added. Now Click Save All "
      },
      disableClose: true
    });
    this.saveClicked.emit()
    this.delaysensors();
  }
  else {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: "Error occured : Try Again adding sensors "
      },
      disableClose: true
    });
  }

  }
  restrictIpInput(event: KeyboardEvent) {
    const allowedChars = /[0-9.]/;
    const inputChar = String.fromCharCode(event.keyCode);
    if (!allowedChars.test(inputChar)) {
      event.preventDefault();
    }
  }
  sensordata:any
  
  saveAll(){
    if(this.confirmsensorData){
      console.log(this.confirmsensorData); 
      if(this.confirmsensorData){
        this.sensorservice.getaddhumidity(this.confirmsensorData).subscribe((response:any)=>{
          console.log(response);
          if(response.success){
            const successDialogRef= this.dialog.open(SuccessstatusComponent,{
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
            }        },
        (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg:   error.message
            },
            disableClose: true
          });
        }
      )
      }
    }
    else if(this.panelData && this.confirmedData){
      const finalData ={
              panelName: this.panelData.panelName,
              
              sensors: this.confirmedData
            }
            console.log(finalData); 
          }
    }
  
    setResponseStatusMessage(response:any){
      if(response.success){
      const successDialogRef= this.dialog.open(SuccessstatusComponent,{
          width:'25%',
          data: {
            flag: true,
            msg: response.message
          },
          disableClose: true
        });
        this.saveClicked.emit()
        this.delayed(successDialogRef);        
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
      async delayed(dialogRef: any) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        dialogRef.close();
      }
    
      async delaysensors() {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
}
