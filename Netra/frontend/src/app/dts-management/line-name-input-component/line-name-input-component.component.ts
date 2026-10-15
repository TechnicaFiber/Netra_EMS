import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';

@Component({
  selector: 'app-line-name-input-component',
  templateUrl: './line-name-input-component.component.html',
  styleUrls: ['./line-name-input-component.component.scss']
})
export class LineNameInputComponentComponent {
  @Output() saveClicked = new EventEmitter<any>();
  isEdit:boolean=false;

  constructor(private readonly dialog:MatDialog ,@Inject(MAT_DIALOG_DATA) public data: any,
  private readonly dtsService:DtsManagementService,){
  }
  ngOnInit(): void {
    this.isEdit = this.data;
    console.log(this.data)
  }
  inoutPoints= new FormGroup({
    name: new FormControl('', Validators.required),
      
  })
  private setDefaultValues() {
    if (this.isEdit) {
      this.inoutPoints.get('name')?.setValue(this.data.lineName)
     
    }
    
  }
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
