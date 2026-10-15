import { Component, EventEmitter, Inject, OnInit, Output, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ImageuploadService } from 'src/app/Service/imageupload.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-add-dts',
  templateUrl: './add-dts.component.html',
  styleUrls: ['./add-dts.component.scss']
})
export class AddDtsComponent implements OnInit {
  selectedConnectionType: string = 'Ethernet';
  @ViewChild('fileInput') fileInput: any;
  @Output() saveClicked = new EventEmitter<any>();
  imageUrl: string | ArrayBuffer | null = null;
  selectedFileName:any
  selectedFiles:any
  uploadProgress: number = 0;
  dtsId:any;
  isEdit:boolean=false;
  comPort:string[]=[];
  version:string[]=['2.0','2.2']
  mandatoryFieldsError: boolean = false;
  existingFileName:any;
  availableChannels: number[] = [2, 4,8];
apiUrl=environment.apiUrl
  title:any
  constructor(private readonly dialog:MatDialog, 
    private readonly dtsService:DtsManagementService,
    private readonly imageUploadService:ImageuploadService,
    @Inject(MAT_DIALOG_DATA) public data: any,
    ){

  }
  ngOnInit(): void {
    this.isEdit = this.data.type == 'edit';
    console.log(this.data)
    this.setDefaultValues();
   
    if (this.isEdit && this.data.editData.com) {
      this.comPort = [this.data.editData.com]; 
    }
    if (this.isEdit && this.data.editData.channelCount) {
      this.dtsInfo.get('channelCount')?.setValue(this.data.editData.channelCount);
    }
  }
  
  dtsInfo = new FormGroup({
    connectionType: new FormControl('Ethernet', Validators.required), 
    com:new FormControl('',Validators.required),
    slaveId:new FormControl('',Validators.required),
    ipAddress:new FormControl('',[Validators.required, 
      Validators.pattern(/^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/)]),
    port:new FormControl('',[Validators.required,Validators.pattern(/^([1-9][0-9]{0,3}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5])$/)
    ]),
    dtsName:new FormControl('',Validators.required),
    channelCount: new FormControl('', Validators.required),
        totalZoneCount:new FormControl('',Validators.required),
    version: new FormControl('',Validators.required),

  })
  onRadioChange(connectionType: string) {
    this.selectedConnectionType = connectionType;
    if (connectionType === 'RTU') {
      this.dtsInfo.get('channelCount')?.setValue("1"); 
      this.dtsInfo.get('channelCount')?.disable();     

  } else {
      this.dtsInfo.get('channelCount')?.reset();      
      this.dtsInfo.get('channelCount')?.enable();     
  }
    this.resetFormFields();
}
changeVersion(e: any) {
  const selectedVersion = e.target.value;
  this.dtsInfo.get('version')?.setValue(selectedVersion, { onlySelf: true });
}
changeChannelCount(e: any) {
  if (this.selectedConnectionType === 'Ethernet') {
    const selectedChannelCount = e.target.value;
    this.dtsInfo.get('channelCount')?.setValue(selectedChannelCount, { onlySelf: true });
  }
}
resetFormFields() {
      this.dtsInfo.markAsUntouched();
}
changeComPort(e: any) {
  const selectedCom = e.target.value;
  this.dtsInfo.get('com')?.setValue(selectedCom, { onlySelf: true });
}
preventNegativeInput(event: KeyboardEvent) {
  if (event.key === '-' || event.key === 'e') {
    event.preventDefault();
  }
}

onFileSelected(event: any) {
  const file: File = event.target.files[0];
  this.imageUrl = URL.createObjectURL(file);
  this.selectedFileName = file.name;
  this.selectedFiles=file
  const fileSize = file.size;
console.log(this.imageUrl)
  let uploadedBytes = 0;
  const progressInterval = setInterval(() => {
    uploadedBytes += 1024 * 1024; 
    this.uploadProgress = Math.round((uploadedBytes / fileSize) * 100);
    if (this.uploadProgress >= 100) {
      clearInterval(progressInterval);
    }
  }, 1000);
}


private setDefaultValues() {
  if (this.isEdit) {
    this.title = "Edit DTS";
    this.selectedConnectionType = this.data.editData.connectionType;
    this.existingFileName = this.data.editData.imageUrl;
    this.dtsInfo.get('dtsName')?.setValue(this.data.editData.dtsName);
    this.dtsInfo.get('channelCount')?.setValue(this.data.editData.channelCount);
    this.dtsInfo.get('totalZoneCount')?.setValue(this.data.editData.totalZoneCount);
    this.dtsInfo.get('port')?.setValue(this.data.editData.port);
    this.dtsInfo.get('ipAddress')?.setValue(this.data.editData.ipAddress);
    this.dtsInfo.get('slaveId')?.setValue(this.data.editData.slaveId);
    this.dtsInfo.get('com')?.setValue(this.data.editData.com);
    this.dtsInfo.get('connectionType')?.setValue(this.data.editData.connectionType);
    this.dtsInfo.get('version')?.setValue(this.data.editData.version);
    if (this.selectedConnectionType === 'RTU') {
      this.dtsInfo.get('channelCount')?.setValue("1"); 
      this.dtsInfo.get('channelCount')?.disable();     
  } else {
      this.dtsInfo.get('channelCount')?.reset();     
      this.dtsInfo.get('channelCount')?.enable();     
  }

  }
  else {
    this.title = "Add DTS";
  }
}
onSaveClick(){
  if (this.dtsInfo.get('connectionType')?.value === 'RTU') {
    const totalZoneCount = this.dtsInfo.get('totalZoneCount')?.value;

    const zoneCountNumber = totalZoneCount ? parseInt(totalZoneCount, 10) : 0;

    if (zoneCountNumber > 10) {
      this.dtsInfo.get('totalZoneCount')?.setErrors({ zoneLimitExceeded: true });
      return; 
    } else {
      this.dtsInfo.get('totalZoneCount')?.setErrors(null);  
    }
  }
  if (!this.checkMandatoryFields()) {
    this.mandatoryFieldsError = true;
    return
  } 
  else {
    this.mandatoryFieldsError = false;
    if (this.dtsInfo.get('connectionType')?.value === 'RTU') {
      this.dtsInfo.get('channelCount')?.enable(); 
      this.dtsInfo.get('channelCount')?.setValue("1"); 
    }
    console.log(this.dtsInfo.value)
    this.isEdit ? this.onEditDts() : this.onAddDts();

  }
}
private filterEmptyValues(payload: { [key: string]: any }): { [key: string]: any } {
  return Object.keys(payload).reduce((acc, key) => {
    if (payload[key] !== '' && payload[key] !== null) {
      acc[key] = payload[key];
    }
    return acc;
  }, {} as { [key: string]: any });
}
onAddDts(){
 

  console.log(this.dtsInfo.value)

  const addDtsValue = this.filterEmptyValues({
    ...this.dtsInfo.value,
    channelCount: Number(this.dtsInfo.get('channelCount')?.value)
  });

  
  console.log(addDtsValue)
  this.dtsService.addDts(addDtsValue).subscribe((response:any)=>{
    this.dtsId=response.dtsId
    this.responseMessage(response)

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



onEditDts() {
  const channelCountValue = Number(this.dtsInfo.get('channelCount')?.value);

  let editDtsPayload: any = {
    id: this.data.editData.id,
    channelCount: channelCountValue,
    connectionType: this.dtsInfo.get('connectionType')?.value,
  };

  if (channelCountValue === 1) {
    // Payload for single-channel DTS
    editDtsPayload = {
      ...editDtsPayload,
      dtsName: this.dtsInfo.get('dtsName')?.value,
      com: this.dtsInfo.get('com')?.value,
      slaveId: this.dtsInfo.get('slaveId')?.value,
      totalZoneCount: this.dtsInfo.get('totalZoneCount')?.value,
      ipAddress: null,
      port: null,
      veersion:null
    };
  } else {
    // Payload for multi-channel DTS
    editDtsPayload = {
      ...editDtsPayload,
      dtsName: this.dtsInfo.get('dtsName')?.value,
      version: this.dtsInfo.get('version')?.value,
      ipAddress: this.dtsInfo.get('ipAddress')?.value,
      port: this.dtsInfo.get('port')?.value,
      totalZoneCount: this.dtsInfo.get('totalZoneCount')?.value,
      slaveId:null,
      com:null
    };
  }

  console.log(editDtsPayload, "edited payload values");

  this.dtsService.editDts(editDtsPayload).subscribe(
    (response: any) => {
      this.responseMessage(response);
    },
    (error) => {
      console.log(error);
      this.dialog.open(FailurestatusComponent, {
        width: '30%',
        data: {
          flag: true,
          msg: error.message,
        },
        disableClose: true,
      });
    }
  );
}

onUpload(){

      let payload = {
        file: this.selectedFiles,
        dtsId: this.isEdit ? this.data.editData.id :this.dtsId

      };
      console.log(payload)
      this.imageUploadService.uploadImage(payload).subscribe((response: any) => {
        if(this.isEdit){
          if(response.success){
            this.dialog.open(SuccessmessageComponent, {
              width: '25%',
              data: {
                flag: true,
                msg: 'DTS device updated successfully'
              },
              disableClose: true
            });
            this.delay();
            this.saveClicked.emit();

          }
          else{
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
        else{
          this.setResponseStatusMessage(response)

        }
      });
    }
  onScanning(){
this.dtsService.onScan().subscribe((response:any)=>{
  this.comPort=response.data
})
  }

setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessmessageComponent, {
      width:'25%',
    height:'auto',
  data:{
    
   
    flag: true,
    msg: "New DTS added successfully "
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
    // this.delay();
    this.saveClicked.emit();

  }
}
responseMessage(response:any){
  if(this.isEdit){
    if(response.success){
      this.dialog.open(SuccessmessageComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: 'DTS updated successfully'
        },
        disableClose: true
      });
      this.delay();
      this.saveClicked.emit();
  
    }
    else{
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
      this.saveClicked.emit();

    }
  
  }
  else{
    this.setResponseStatusMessage(response)
  
  }
}

async delay() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}
onCancel(){
  this.dialog.closeAll();
}
removeImage(){
  console.log("clickkkk")
  this.imageUrl = null; 
  this.selectedFileName = null; 
  this.selectedFiles = null; 
  if (this.isEdit) {
    this.data.editData.imageUrl = null;
    this.selectedFileName = this.imageUrl ? null : this.selectedFileName;

  }
}
checkMandatoryFields(): boolean {
  const mandatoryFields = ['dtsName', 'channelCount', 'totalZoneCount'];
  if (this.dtsInfo.get('connectionType')?.value === 'Ethernet') {
    mandatoryFields.push('ipAddress', 'port');
    const ipAddressControl = this.dtsInfo.get('ipAddress');
    if (ipAddressControl && ipAddressControl.invalid) {
      return false;
    }
  
    // Check port number format
    const portControl = this.dtsInfo.get('port');
    if (portControl && portControl.invalid) {
      return false; 
    }
  } else {
    mandatoryFields.push('com', 'slaveId');
  }

  for (const field of mandatoryFields) {
    if (!this.dtsInfo.get(field)?.value) {

      return false;
    }
  }
 
console.log(mandatoryFields)

  return true;
}


}
 