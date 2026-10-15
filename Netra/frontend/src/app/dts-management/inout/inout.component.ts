import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-inout',
  templateUrl: './inout.component.html',
  styleUrls: ['./inout.component.scss']
})
export class InoutComponent {
  channels: { name: string,zonestartx:string ,zonestarty:string, 
    zonestopx:string,zonestopy:string, zonestart:string,zonestop:string
}[] = [];
isEdit:boolean=false;
title:any;
mandatoryFieldsError: boolean = false;

@Output() saveClicked = new EventEmitter<any>();

  constructor(private readonly dialog:MatDialog ,@Inject(MAT_DIALOG_DATA) public data: any,
  private readonly dtsService:DtsManagementService,){
  }
  ngOnInit(): void {
    this.isEdit = this.data;
    this.setDefaultValues();
  }
  inoutPoints= new FormGroup({
    forwardIn: new FormControl('', Validators.required),
     forwardOut: new FormControl('', Validators.required),
     reverseIn: new FormControl('', Validators.required),
     reverseOut: new FormControl('', Validators.required),

  })
  private setDefaultValues() {
    if (this.isEdit) {
      this.inoutPoints.get('forwardIn')?.setValue(this.data.forwardIn);
      this.inoutPoints.get('forwardIn')?.setValue(this.data.forwardIn)
     
    }
    
  }
  onSaveClick(){
   
    const addZone = this.inoutPoints.value as { [key: string]: string | null };

    Object.keys(addZone).forEach((key: string) => {
      if (addZone[key] === '' || addZone[key] === null) {
        delete addZone[key];
      }
    });
  
    this.dialog.open(SuccessstatusComponent, {
      width:'25%',

data:{
flag: true,
msg: "In Out points saved Successfully"
},
disableClose: true
    });
   this.saveClicked.emit({
    forwardIn: this.inoutPoints.value.forwardIn!,
    forwardOut: this.inoutPoints.value.forwardOut!,
    reverseIn: this.inoutPoints.value.reverseIn!,
    reverseOut: this.inoutPoints.value.reverseOut!
  });

 this.delay();


}

async delay() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}
  onCancel(){
    this.dialog.closeAll();
  }
 
}
