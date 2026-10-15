import { ChangeDetectorRef, Component, EventEmitter, Output } from '@angular/core';
import { Input } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-add-device',
  templateUrl: './add-device.component.html',
  styleUrls: ['./add-device.component.scss']
})
export class AddDeviceComponent {
  @Input() panelData:any;
  @Output() confirmData:EventEmitter<any> = new EventEmitter();
  @Output() confirmsensorData:EventEmitter<any>=new EventEmitter();
  @Output() saveClicked = new EventEmitter<any>();
  numberofloops:number|null=null;
  addedDevices:any[]=[]
  sensorName:string='';
  deviceId:any;
  totalLoops:number=0;
  sensorTypes:string[]=[]
  selectedSensorType:string='';
selectedLoop:any;
selectedLoopId: number | null = null;
loopCard: { id: number; loopCardId: number }[] = [];
temperatureValue:number |null = null
humidityValue:number |null = null
isthreshold:boolean=false
humiditycompview:string=''
tempcompview:string=''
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

constructor(private cdr:ChangeDetectorRef,private sensorservice:SensorService,private readonly dialog:MatDialog){

}

sensors:{type:string;names:{name:any,selectedloop:any,deviceId:any}[],expanded?:boolean}[]=[]

  ngOnChanges():void{
    if(this.panelData){
      console.log('Received data ',this.panelData);
      if(this.panelData.typeofSensor=='Sensor'){
        this.getsensorlistdropdown();
        this.isthreshold=true
      }
      else{
        console.log(this.panelData.panelId);
        this.listloopcardwithpanelId()
        this.getsensorlistdropdown();
      }
    }
  }

  selecttemperature(operator:any){
    this.temperatureCompare = operator.value ;
    this.tempcompview = operator.display;
    console.log(this.temperatureCompare);
    this.cdr.detectChanges();
  }
  selecthumidity(operator:any){
    this.humidityCompare = operator.value;
    this.humiditycompview = operator.display;
    this.cdr.detectChanges();
  }
 
  listloopcardwithpanelId(){
    console.log(this.panelData.panelId);
    this.sensorservice.getLoopcard({id:this.panelData.panelId}).subscribe((response:any)=>{
      console.log(response);
    this.loopCard = response.data;
    console.log(this.loopCard);
     })
  }

  getsensorlistdropdown(){
    if(this.panelData.typeofSensor=='Sensor'){
      this.sensorservice.getlistsensortype().subscribe((response:any)=>{
        console.log(response.data);
        this.sensorTypes = response.data || [];
        console.log("Available sensor types",this.sensorTypes);
      })
    }
    else{
      this.sensorservice.getPannlsensortype().subscribe((response:any)=>{
        this.sensorTypes = response.data ||[];
        console.log(this.sensorTypes);
      })
    }

  }


  changeLoopCard() {
    console.log(this.selectedLoop);
    
    const selectedCard = this.loopCard.find(card => card.loopCardId === this.selectedLoop);
  this.selectedLoopId = selectedCard ? selectedCard.id : null;
  console.log('Selected Loop ID:', this.selectedLoopId);
  }

  isFormValid(): boolean {
    if (this.panelData?.typeofSensor === 'Sensor') {
      return (
        this.sensorName.trim() !== '' &&
        this.temperatureValue !== null &&
        this.humidityValue !== null &&
        this.temperatureCompare.trim() !== '' &&
        this.humidityCompare.trim() !== ''
      );
    } else {
      return (
        this.sensorName.trim() !== '' && 
        this.selectedSensorType.trim() !== '' && 
        this.deviceId !== null &&
      this.deviceId !== undefined &&
      this.selectedLoop !== null &&
      this.selectedLoop !== undefined
      );
    }
    
  }

onAdd(){
  if(this.panelData.typeofSensor=='Sensor'){
    const sensorsPayload ={
      name :this.sensorName,
      ip:this.panelData.ipAddress,
      port:this.panelData.port,
      temperatureThreshold:this.temperatureValue,
      humidityThreshold:this.humidityValue,
      temperatureCompare:this.temperatureCompare,
      humidityCompare:this.humidityCompare
    }
    console.log(sensorsPayload);
this.confirmsensorData.emit(sensorsPayload)
  }
  else{
// const isDuplicate = this.sensors.some(sensor=>sensor.names.some(nameObj=>nameObj.deviceId==this.deviceId));
// if(isDuplicate){
//   alert('Error: Device ID already exists. Cannot be added again.');
//   return;
// }
const isDuplicate = this.sensors.some(sensor =>
  sensor.names.some(nameObj =>
    nameObj.deviceId == this.deviceId &&
    nameObj.selectedloop == this.selectedLoop
  )
);

if (isDuplicate) {
  alert('Error: Device ID already exists in this loop card.');
  return;
}
    const sensorData=
    {
      sensorType: this.selectedSensorType,
      name: this.sensorName,
      loopCardId: this.selectedLoop,
      deviceId:this.deviceId,
    }
    console.log(sensorData);
    const sensorIndex = this.sensors.findIndex(sensor=> sensor.type=== this.selectedSensorType);
    if(sensorIndex !==-1){
       this.sensors[sensorIndex].names.push({name:this.sensorName,selectedloop:this.selectedLoop,deviceId:this.deviceId})
    }else{
      this.sensors.push({
        type: this.selectedSensorType,
        names: [{ name: this.sensorName,selectedloop:this.selectedLoop,deviceId:this.deviceId}],
        expanded:true
      })
    }
    console.log(this.sensors); 
    this.resetFormFields(); 
  }
}

resetFormFields() {
  this.selectedSensorType = '';
  this.sensorName = '';
  this.selectedLoop = null;
  this.deviceId = null;
  this.temperatureValue = null;
  this.humidityValue = null;
  this.temperatureCompare = '';
  this.humidityCompare = '';
}


removetype(index: number) {
  this.sensors.splice(index, 1); 
}

removesensor(sensorIndex: number, nameIndex: number) {
  this.sensors[sensorIndex].names.splice(nameIndex, 1); 
}

toggleSensor(sensor:any){
  sensor.expanded = !sensor.expanded
}



onConfirm() {
  console.log(this.sensors);
  
  const formattedData = this.sensors?.flatMap(sensor => 
    (sensor.names || []).map(name => ({
      name: name.name,
      loopCardId:name.selectedloop,
      deviceId: name.deviceId,
      sensorType: sensor.type
    }))
  );

  console.log(formattedData); 
  this.sensorservice.addSensor(formattedData).subscribe((response:any)=>{
    console.log(response);
    if(this.confirmsensorData){
        this.dialog.open(SuccessstatusComponent,{
          width:'25%',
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
  })
}

async delay() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}

}

