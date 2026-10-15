import { Component, ElementRef, EventEmitter, Inject, OnInit, Output, ViewChild } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ImageuploadService } from 'src/app/Service/imageupload.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';
export class Coordinates {
  zone: number | undefined;
  startX: number | undefined;
  startY: number | undefined;
  stopX: number | undefined;
  stopY: number | undefined;
}
@Component({
  selector: 'app-add-zone',
  templateUrl: './add-zone.component.html',
  styleUrls: ['./add-zone.component.scss']
})
export class AddZoneComponent implements OnInit {

@Output() saveClicked = new EventEmitter<any>();
@ViewChild('floorPlanCanvas', { static: false }) floorPlanCanvas!: ElementRef<HTMLCanvasElement>;
apiUrl=environment.apiUrl
  imageUrl: string | ArrayBuffer | null = null;
  selectedFileName: any;
  uploadProgress: any;
  isToggleChecked: boolean = false;
  isRateChecked: boolean = false;
  isMaxTempChecked: boolean = false;
  isMinTempChecked: boolean = false;
  isPrealarm: boolean = false;
  isDeviation: boolean = false;
  isEdit:boolean=false
  isSingleChannel:boolean=false;
  zoneId:any
  selectedFiles:any
  title:any;
  mandatoryFieldsError: boolean = false;
  showTooltip: boolean = false;
  tooltipText: string = '';
  enteredCoordinates: { zoneStartX: number, zoneStartY: number, zoneStopX: number, zoneStopY: number }[] = [];
  tooltipCoordinates: { startX: number, startY: number } | null = null;
  
  constructor(private readonly dialog:MatDialog ,private readonly formBuilder: FormBuilder,
    @Inject(MAT_DIALOG_DATA) public data: any,private readonly dtsService:DtsManagementService,
    ){
  
    }
zoneInfo=new FormGroup({
  zoneName:new FormControl ('', Validators.required),
  zoneStartX: new FormControl ('', Validators.required),
  zoneStartY: new FormControl ('', Validators.required),
  zoneStopX: new FormControl ('', Validators.required),
  zoneStopY: new FormControl ('', Validators.required),
  zoneStop: new FormControl ('',Validators.required),
  zoneStart: new FormControl ('',  Validators.required),
  subzoneCount: new FormControl ('',  Validators.required),
  prealarmValue:new FormControl ('', Validators.required),
  deviationAlarmValue: new FormControl ('', Validators.required),
  maxTempValue: new FormControl ('', Validators.required),
  minTempValue: new FormControl ('', Validators.required),

  tempRateValue: new FormControl ('', Validators.required),
  relay: new FormControl ('', Validators.required),
  tempRateEnable: new FormControl(false),
  maxTempEnable: new FormControl(),
  minTempEnable: new FormControl(),

  prealarmEnable: new FormControl(),
  deviationAlarmEnable: new FormControl()
})
    
  ngOnInit(){
  this.isEdit = this.data.type == 'edit';
  this.isSingleChannel=this.data.connectionType=='RTU'
  console.log(this.data)
  this.setDefaultValues();
  if (this.isEdit && this.data.editData.imageUrl) {
    const urlParts = this.data.editData.imageUrl.split('/');
    console.log(urlParts)
    const fileName = urlParts[urlParts.length - 1];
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

addCoordinates() {
   
      const zoneStartX = Number(this.zoneInfo.get('zoneStartX')?.value);
      const zoneStartY = Number(this.zoneInfo.get('zoneStartY')?.value);
      const zoneStopX = Number(this.zoneInfo.get('zoneStopX')?.value);
      const zoneStopY = Number(this.zoneInfo.get('zoneStopY')?.value);

      this.enteredCoordinates.push({ zoneStartX, zoneStartY, zoneStopX, zoneStopY });

      this.zoneInfo.get('zoneStartX')?.reset();
      this.zoneInfo.get('zoneStartY')?.reset();
      this.zoneInfo.get('zoneStopX')?.reset();
      this.zoneInfo.get('zoneStopY')?.reset();   
  }

private setDefaultValues() {
  if (this.isEdit) {
    this.title = "Edit Zone";
    this.zoneInfo.get('zoneName')?.setValue(this.data.editData.zoneName);
    this.zoneInfo.get('zoneStart')?.setValue(this.data.editData.zoneStart)
    this.zoneInfo.get('zoneStop')?.setValue(this.data.editData.zoneStop)
    this.zoneInfo.get('subzoneCount')?.setValue(this.data.editData.subzoneCount)
    this.zoneInfo.get('prealarmValue')?.setValue(this.data.editData.prealarmValue)
    this.zoneInfo.get('deviationAlarmValue')?.setValue(this.data.editData.deviationAlarmValue)
    this.zoneInfo.get('maxTempValue')?.setValue(this.data.editData.maxTempValue)
    this.zoneInfo.get('minTempValue')?.setValue(this.data.editData.minTempValue)

    this.zoneInfo.get('tempRateValue')?.setValue(this.data.editData.tempRateValue)
    this.zoneInfo.get('relay')?.setValue(this.data.editData.relay)
    this.zoneInfo.get('tempRateEnable')?.setValue(this.data.editData.tempRateEnable)
    this.zoneInfo.get('maxTempEnable')?.setValue(this.data.editData.maxTempEnable)
    this.zoneInfo.get('minTempEnable')?.setValue(this.data.editData.minTempEnable)

    this.zoneInfo.get('prealarmEnable')?.setValue(this.data.editData.prealarmEnable)
    this.zoneInfo.get('deviationAlarmEnable')?.setValue(this.data.editData.deviationAlarmEnable)
    this.enteredCoordinates = this.data.editData.coordinates.map((coordinate: any) => {
      return {
          zoneStartX: coordinate.zoneStartX,
          zoneStartY: coordinate.zoneStartY,
          zoneStopX: coordinate.zoneStopX,
          zoneStopY: coordinate.zoneStopY
      };
  });
  }
  else {
    this.title = "Add Zone";
  }
}

onSaveClick(){
  if (!this.checkMandatoryFields()  ) {
    this.mandatoryFieldsError = true;
  } else {
    this.isEdit ? this.onEditZone() : this.onAddZone();

  }
}
onAddZone() {
  const addZone = this.zoneInfo.value as { [key: string]: string | null };

  Object.keys(addZone).forEach((key: string) => {
    if (addZone[key] === '' || addZone[key] === null) {
      delete addZone[key];
    }
  });
  const payload = {
    channelId: this.data.channelId,
    ...addZone,
  };
console.log(payload)
  this.dtsService.addZone(payload).subscribe((response:any)=>{
    console.log(response)

    if(response.success){
     this.setResponseStatusMessage(response)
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
onEditZone() {
  console.log("edit")
  const currentValues = this.zoneInfo.value as { [key: string]: any };
  const originalValues = this.data.editData as { [key: string]: any };

  const updatedFields: { [key: string]: any } = {};

  Object.keys(currentValues).forEach((key: string) => {
    const currentValue = currentValues[key];
    const originalValue = originalValues[key];

    if (currentValue === '' || currentValue === null) return;

    if (currentValue !== originalValue) {
      updatedFields[key] = currentValue;
    }
  });
  let payload={
    id:this.data.editData.id,
    channelId:this.data.channelId,
    ...updatedFields,

    }
    console.log(payload,"editpayload")
      this.dtsService.editZone(payload).subscribe((response: any) => {
        if(response.success){
          this.dialog.open(SuccessmessageComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: response.message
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
      }
    );
    
 
  }
 
  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessmessageComponent, {
        width:'30%',
  height:'auto',
data:{
 
  flag: true,
  msg: "New Zone added successfully "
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


toggleInput() {
  this.isToggleChecked = !this.isToggleChecked;
}

toggleMaxTempInput() {
  this.isMaxTempChecked = !this.isMaxTempChecked;
}
toggleMinTempInput() {
  this.isMinTempChecked = !this.isMinTempChecked;
}
togglePrealarm(){
    this.isPrealarm = !this.isPrealarm;

}
toggleDeviation(){
  this.isDeviation = !this.isDeviation;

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

getImageWidth(): number {
  const imgElement = document.querySelector('.imge') as HTMLImageElement;
  return imgElement ? imgElement.width : 0;
}

getImageHeight(): number {
  const imgElement = document.querySelector('.imge') as HTMLImageElement;
  return imgElement ? imgElement.height : 0;
}



 
removeImage(){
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
    await new Promise(resolve => setTimeout(resolve, 1500));
    this.dialog.closeAll();
  }
  checkMandatoryFields(): boolean {
    const mandatoryFields = ['zoneName','zoneStop','zoneStart',
   'relay',]
   
  
   for (const field of mandatoryFields) {
    const fieldValue = this.zoneInfo.get(field)?.value;
    if (fieldValue === null || fieldValue === undefined || fieldValue === '') {
      return false;
    }
    }
   
    return true;
  }

  editCoordinates(index: number) {
    const coordinates = this.enteredCoordinates[index];
    const zoneStartX = coordinates.zoneStartX.toString();
    const zoneStartY = coordinates.zoneStartY.toString();
    const zoneStopX = coordinates.zoneStopX.toString();
    const zoneStopY = coordinates.zoneStopY.toString();

    this.zoneInfo.patchValue({
        zoneStartX: zoneStartX,
        zoneStartY: zoneStartY,
        zoneStopX: zoneStopX,
        zoneStopY: zoneStopY
    });

    this.enteredCoordinates.splice(index, 1);
}
validateNumber(control: FormControl) {
  const value = control.value;
  if (value === null || value === undefined || value === '') {
    return { required: true };
  } else if (isNaN(value)) {
    return { invalidNumber: true };
  } else {
    return null;
  }
}
}