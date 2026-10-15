import { Component, EventEmitter, Inject, OnInit, Output, ViewChild } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ImageuploadService } from 'src/app/Service/imageupload.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-add-channel',
  templateUrl: './add-channel.component.html',
  styleUrls: ['./add-channel.component.scss']
})
export class AddChannelComponent implements OnInit {
  @ViewChild('fileInput') fileInput: any;
  @Output() saveClicked = new EventEmitter<any>();

  imageUrl: string | ArrayBuffer | null = null;
  selectedFileName:any
  uploadProgress: number = 0;
  channels: { name: string, length: string }[] = [];
  isEdit:boolean=false;
  title:any;
  channelId:any
  selectedFiles:any
  apiUrl=environment.apiUrl
  mandatoryFieldsError: boolean = false;
  constructor(private readonly dialog:MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private readonly dtsService:DtsManagementService,
    private readonly imageUploadService:ImageuploadService){
   
  }
  ngOnInit(): void {
    this.isEdit = this.data.type == 'edit';
console.log(this.data);
this.setDefaultValues();
if (this.isEdit && this.data.editData.imageUrl) {
  const urlParts = this.data.editData.imageUrl.split('/');
  const fileName = urlParts[urlParts.length - 1];
console.log(urlParts);
console.log(fileName)
  fetch(this.data.editData.imageUrl)
    .then(response => response.blob())
    .then(blob => {
      const file = new File([blob], fileName, { type: 'image/png' });
      this.selectedFiles = file;
      this.selectedFileName = file.name;
    })
    .catch(error => console.error('Error fetching existing image:', error));
}
else{
  this.imageUrl=this.selectedFiles;
}
console.log(this.apiUrl+this.data.editData.imageUrl)
  }
  
  channelInfo = new FormGroup({
    channelName: new FormControl('', Validators.required), 
    channelLength:new FormControl('',Validators.required),
    zoneCount:new FormControl('',Validators.required),

  })
  private setDefaultValues() {
    if (this.isEdit) {
      this.title = "Edit Channel";
      this.channelInfo.get('channelName')?.setValue(this.data.editData.channelName);
      this.channelInfo.get('channelLength')?.setValue(this.data.editData.channelLength);
      this.channelInfo.get('zoneCount')?.setValue(this.data.editData.zoneCount)
  
    }
    else {
      this.title = "Add Channel";
    }
  }

  onSaveClick(){
    if (!this.checkMandatoryFields()) {
      this.mandatoryFieldsError = true;
    } else {
      this.isEdit ? this.onEditChannel() : this.onAddChannel();
  
    }
  }

  onEditChannel() {
    const currentValues = this.channelInfo.value as { [key: string]: string | null };
    const originalValues = this.data.editData as { [key: string]: any };
  
    const updatedFields: { [key: string]: any } = {};
  
    Object.keys(currentValues).forEach((key: string) => {
      const currentValue = currentValues[key];
      const originalValue = originalValues[key];
  
      // Include only fields that are non-empty and have changed
      if (
        currentValue !== null &&
        currentValue !== '' &&
        currentValue !== originalValue
      ) {
        updatedFields[key] = currentValue;
      }
    });
  
 
  
    const payload = {
      id: this.data.editData.channelId,
      deviceId: this.data.deviceId,
      ...updatedFields
    };
  
    console.log(payload, "payload");
  
    this.dtsService.editChannel(payload).subscribe(
      (response: any) => {
        this.channelId = response.channelId;
  
        if (this.selectedFiles) {
          this.onUpload();
        }
         else if(response.success) {
            this.dialog.open(SuccessstatusComponent, {
              width: '25%',
              data: {
                flag: true,
                msg: 'Channel Updated successfully'
              },
              disableClose: true
            });
            this.saveClicked.emit();
            this.delay();
          }
         else {
            this.setResponseStatusMessage(response);
          }
        
      },
      (error) => {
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
  
  onAddChannel(){
    const addChannel = this.channelInfo.value as { [key: string]: string | null };

    Object.keys(addChannel).forEach((key: string) => {
      if (addChannel[key] === '' || addChannel[key] === null) {
        delete addChannel[key];
      }
    });
    let payload={
      deviceId:this.data.deviceId,
      ...addChannel
    }

    this.dtsService.addChannel(payload).subscribe((response:any)=>{
      this.channelId=response.channelId
      if(this.selectedFiles){
        this.onUpload();

      }
      else{
        this.setResponseStatusMessage(response);
      }
  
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
    }

    )
   
  }
  preventNegativeInput(event: KeyboardEvent) {
    if (event.key === '-' || event.key === 'e') {
      event.preventDefault();
    }
  }
  
  onUpload(){

    let payload = {
      file: this.selectedFiles,
      channelId: this.isEdit ? this.data.editData.channelId :this.channelId

    };
    console.log(payload)
    this.imageUploadService.uploadImage(payload).subscribe((response: any) => {
      if(this.isEdit){
        if(response.success){
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: 'Channel Updated successfully'
            },
            disableClose: true
          });
          this.saveClicked.emit();

          this.delay();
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
  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessmessageComponent, {
        width:'25%',
        height:'auto',
      data:{
      
        flag: true,
        msg: "New channel added successfully "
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

  onCancel(){
    this.dialog.closeAll();
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2500));
    this.dialog.closeAll();
  }
  checkMandatoryFields(): boolean {
    const mandatoryFields = ['channelName', 'channelLength', 'zoneCount'];
   
  
    for (const field of mandatoryFields) {
      if (!this.channelInfo.get(field)?.value) {
        return false;
      }
    }
    return true;
  }
}
