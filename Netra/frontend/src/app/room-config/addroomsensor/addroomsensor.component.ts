import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { RoomconfigService } from 'src/app/Service/roomconfig.service';
import { SensorService } from 'src/app/Service/sensor.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-addroomsensor',
  templateUrl: './addroomsensor.component.html',
  styleUrls: ['./addroomsensor.component.scss']
})
export class AddroomsensorComponent implements OnInit {
  @Input() selectedRoom: any;
  @Input() roomData: any;
  @Output() saveClicked = new EventEmitter<any>();
  @Output() confirmSensors= new EventEmitter<any>();

  sensorTypes: string[] = ['Humidity Sensor', 'Smoke Sensor', 'Camera Sensor'];
  sensorspecific: { id: number, name: string, type:any }[] = [];
  form!: FormGroup;
  addedEquipment: any[] = [];
  selectedSensorType: string = '';

  constructor(private readonly fb: FormBuilder, 
    private sensorservice: SensorService, 
    private roomconfigservice:RoomconfigService,
    private readonly dialog: MatDialog,) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      equipmentType: [''],
      sensorType: ['']
    });
    console.log(this.form);
    
console.log(this.roomData?.data.sensors);
if(this.roomData?.data.sensors){
  this.addedEquipment= this.roomData.data.sensors
}
    this.form.get('equipmentType')!.valueChanges.subscribe(value => {
      this.onsensorChanges(value);
    });

    console.log(this.selectedRoom);
  }

  onsensorChanges(selectedSensor: string): void {
    this.selectedSensorType = selectedSensor
    if (selectedSensor == 'Humidity Sensor') {
      this.sensorservice.gethumiditylist().subscribe((response: any) => {
        if(response.success){
          this.sensorspecific = response.data.map((sensor:any)=>({ id: sensor.id, name: sensor.name, type: 'Humidity Sensor' }));
          
        }else{
          this.sensorspecific =[];
          console.error("Error")
        }
        console.log(this.sensorspecific);
        
      }, (error) => {
        this.sensorspecific =[]
        console.error('Error fetching humidity sensors:', error);
      });
    } else if( selectedSensor =='Smoke Sensor') {
      this.sensorservice.smokesensorlist().subscribe((response:any)=>{
        if(response.success){
          this.sensorspecific = response.data.map((sensor:any)=>({ id: sensor.id, name: sensor.name, type: 'Smoke Sensor' }));
        }else{
          this.sensorspecific =[];
          console.error("Error")
        }
        console.log(this.sensorspecific);
        
      })
    }
    else if( selectedSensor =='Camera Sensor') {
      this.sensorservice.getallcameralist().subscribe((response:any)=>{
        if(response.success){
          this.sensorspecific = response.data.flatMap((sensor: any) => 
            sensor.Cameras.map((camera: any) => ({
              id: camera.id,
              name: camera.name,
              type: 'Camera Sensor',
              isOnline: camera.isOnline,
              connectionType: camera.connectionType,
              channel: camera.channel,
              rtsplink: camera.rtsplink
            }))
          );
        }else{
          this.sensorspecific =[];
          console.error("Error")
        }
        console.log(this.sensorspecific);
        
      })
    }
  }

  updateSensorOptions(selectedSensor: string): void {
    this.form.get('sensorType')!.reset();
  }

  addEquipment(equipment: { id: number, name: string,type: string }): void {
    const type = this.form.get('equipmentType')!.value;
    let category = this.addedEquipment.find(cat => cat.type === type);
         console.log(this.addedEquipment);
         
    const isDuplicate = this.addedEquipment.some(cat => cat.type === type && cat.items.some((item: { id: number }) => item.id === equipment.id));

    if (!isDuplicate) {
      if (!category) {
        category = { type, items: [], expanded: true };
        this.addedEquipment.push(category);
      }
      category.items.push({ name: equipment.name, id: equipment.id });
      console.log(`Added ${equipment.name} with ID ${equipment.id} to ${type}`);
  console.log(this.addedEquipment)
      this.sensorspecific = this.sensorspecific.filter((sensor: { id: number, name: string }) => sensor.id !== equipment.id);
    console.log(this.sensorspecific,"Specific Sensors");
    
    } else {

      console.log(`ID ${equipment.id} already exists in the equipment list for type ${type}.`);
      
    }
    console.log(this.addedEquipment);
    
  }

  removeEquipment(type: string, id: string): void {
    const categoryIndex = this.addedEquipment.findIndex(cat => cat.type === type);
    if (categoryIndex !== -1) {
      const category = this.addedEquipment[categoryIndex];
      const removedItem: any = category.items.find((item: any) => item.id === id);
  
      if (removedItem) {
        console.log(`Removing ${removedItem.name} with ID ${removedItem.id} from ${type} category.`);
        category.items = category.items.filter((item: { id: string }) => item.id !== id);
  
        if (category.items.length === 0) {
          this.addedEquipment.splice(categoryIndex, 1);
        }
  
        console.log(category.items);
      } else {
        console.warn(`Item with ID ${id} not found in ${type} category.`);
      }
    } else {
      console.warn(`Category ${type} not found.`);
    }

  }

  removeCategory(type: string): void {
    this.addedEquipment = this.addedEquipment.filter(cat => cat.type !== type);
  }

  toggleCategory(type: string): void {
    const category = this.addedEquipment.find(cat => cat.type === type);
    if (category) {
      category.expanded = !category.expanded;
    }
  }

  generateId(): string {
    return '#' + Math.floor(Math.random() * 10000).toString();
  }

  getFinalSelectedEquipment(): string {
    let result = '';
    this.addedEquipment.forEach((category, index) => {
      category.items.forEach((item: { id: string, name: string }, itemIndex: number) => {
        result += `"type":"${category.type}","id":"${item.id}"`;
        if (index !== this.addedEquipment.length - 1 || itemIndex !== category.items.length - 1) {
          result += ',';
        }
      });
    });
    return result;
  }

  storeSelectedEquipment(): void {
    let result: { type: string, id: string }[] = [];
  
    this.addedEquipment.forEach((category: any) => {
      category.items.forEach((item: any) => {
        result.push({ type: category.type, id: item.id });
      });
    });
    this.roomconfigservice.setSelectedEquipment(result);
    if(result){
      console.log("Confirmed");
      if(result){
 const dialogRef =  this.dialog.open(SuccessstatusComponent,{
          width:'25%',
          data:{
            flag:true,
            msg:"Sensors added"
          },
          disableClose:true
        })
        this.confirmSensors.emit();
          this.saveClicked.emit();
          this.delay(dialogRef);
      }
    }
    else{
      const dialogRef = this.dialog.open(FailurestatusComponent,{
        width:'25%',
          data:{
            flag:true,
            msg:"Failed adding sensors"
          },
          disableClose:true
      })
      this.saveClicked.emit();
      this.delay(dialogRef);
    }
    console.log('Final selected equipment:', result);
  }
  

  async delay(dialogRef:MatDialogRef<any>) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    dialogRef.close();
  }

}