import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';

@Component({
  selector: 'app-add-sub-zone',
  templateUrl: './add-sub-zone.component.html',
  styleUrls: ['./add-sub-zone.component.scss']
})
export class AddSubZoneComponent implements OnInit{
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
    this.isEdit = this.data.type == 'edit';
    console.log(this.data.editData)
    this.setDefaultValues();
  }
  subZoneInfo= new FormGroup({
    subzoneName: new FormControl('', Validators.required),
      subzoneStart: new FormControl('', [Validators.required, Validators.min(0)]),
      subzoneStop: new FormControl('', [Validators.required, Validators.min(0)]),
      
  })
  private setDefaultValues() {
    if (this.isEdit) {
      this.title = "Edit SubZone";
      this.subZoneInfo.get('subzoneName')?.setValue(this.data.editData.subzoneName);
      this.subZoneInfo.get('subzoneStart')?.setValue(this.data.editData.subzoneStart)
      this.subZoneInfo.get('subzoneStop')?.setValue(this.data.editData.subzoneStop)
     
    }
    else {
      this.title = "Add SubZone";
    }
  }
  onSaveClick(){
    if (!this.checkMandatoryFields()) {
      this.mandatoryFieldsError = true;
    } else {
      this.isEdit ? this.onEditSubZone() : this.onAddSubZone();
  
    }
  }

  onEditSubZone() {
    const currentFormValue = this.subZoneInfo.value as { [key: string]: string | null };
    const originalValue = this.data.editData;
  
    Object.keys(currentFormValue).forEach((key: string) => {
      if (currentFormValue[key] === '' || currentFormValue[key] === null) {
        delete currentFormValue[key];
      }
    });
  
    // Pick only edited fields
    const editedFields: { [key: string]: string } = {};
    Object.keys(currentFormValue).forEach((key: string) => {
      if (currentFormValue[key] !== originalValue[key]) {
        editedFields[key] = currentFormValue[key]!;
      }
    });
  
    const payload = {
      id: this.data.editData.id,
      zoneId: this.data.zoneId,
      ...editedFields
    };
  
    console.log(payload);
  
    this.dtsService.editSubzone(payload).subscribe(
      (response: any) => {
        this.setResponseStatusMessage(response);
      },
      (error) => {
        console.log(error);
        this.dialog.open(FailurestatusComponent, {
          width: '30%',
          data: {
            flag: true,
            msg: error.message
          },
          disableClose: true
        });
      }
    );
  }
  
  onAddSubZone() {
    const addZone = this.subZoneInfo.value as { [key: string]: string | null };

    Object.keys(addZone).forEach((key: string) => {
      if (addZone[key] === '' || addZone[key] === null) {
        delete addZone[key];
      }
    });
let payload={
zoneId:this.data.zoneId,
...addZone
}  
this.dtsService.addSubzone(payload).subscribe((response:any)=>{
  this.setResponseStatusMessage(response)
},
(error) => {
  console.log(error)
  this.dialog.open(FailurestatusComponent, {
    width: '30%',
    data: {
      flag: true,
      msg: error.message
    },
    disableClose: true
  });
})

}
setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessmessageComponent, {
      width:'25%',

data:{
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

preventNegativeInput(event: KeyboardEvent) {
  if (event.key === '-' || event.key === 'e') {
    event.preventDefault();
  }
}

async delay() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}
  onCancel(){
    this.dialog.closeAll();
  }
  checkMandatoryFields(): boolean {
    const mandatoryFields = ['subzoneName', 'subzoneStart', 'subzoneStop'];
   
    for (const field of mandatoryFields) {
      const value = this.subZoneInfo.get(field)?.value;
      if (value === null || value === undefined || value === '') {
        return false;
      }
    }
    return true;
  }
}
