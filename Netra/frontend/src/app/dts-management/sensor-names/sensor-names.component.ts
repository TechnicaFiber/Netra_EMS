import { Component, EventEmitter, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';

@Component({
  selector: 'app-sensor-names',
  templateUrl: './sensor-names.component.html',
  styleUrls: ['./sensor-names.component.scss']
})
export class SensorNamesComponent {
  @Output() saveClicked = new EventEmitter<any>();

  constructor(private readonly dialog:MatDialog){}
 
  inoutPoints= new FormGroup({
    name: new FormControl('', Validators.required),
      
  })

  onSaveClick(){
   
    const addZone = this.inoutPoints.value as { [key: string]: string | null };

    Object.keys(addZone).forEach((key: string) => {
      if (addZone[key] === '' || addZone[key] === null) {
        delete addZone[key];
      }
    });
  
   
   this.saveClicked.emit({
    name: this.inoutPoints.value.name!,
  });

  this.dialog.closeAll();


}
onCancel(){
  this.dialog.closeAll();
}
}


