import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { VendorConfigurationService } from 'src/app/Service/vendor-configuration.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessmessageComponent } from 'src/app/Shared/shared/successmessage/successmessage.component';

@Component({
  selector: 'app-addpanelconfig',
  templateUrl: './addpanelconfig.component.html',
  styleUrls: ['./addpanelconfig.component.scss']
})
export class AddpanelconfigComponent implements OnInit{

@Output() saveClicked = new EventEmitter<any>();
uploadProgress = 0;
isUploading = false;
selectedFileName = '';
selectedFile: File | null = null;
  isEdit: boolean=false;
  title: any;
  formSubmitted = false;
constructor( private fb:FormBuilder,
  private vendorService:VendorConfigurationService,
  @Inject(MAT_DIALOG_DATA) public data: any,
  private dialog:MatDialog,

){}
ngOnInit(): void {
  this.isEdit = this.data.type == 'edit';
  this.setDefaultValues();
console.log(this.data)
}
panelForm = this.fb.group({
  vendorName: ['', Validators.required],
  model: ['', Validators.required]
});

private setDefaultValues() {
  if (this.isEdit) {
    this.title = "Edit Vendor";
    this.panelForm.get('vendorName')?.setValue(this.data.editData.vendorName);
    this.panelForm.get('model')?.setValue(this.data.editData.model);

  }
  else {
    this.title = "Add Vendor";
  }
}
onFileSelected(event: any) {
  const file: File = event.target.files[0];
  
  if (!file) return;
  if (file) {
    const validTypes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    ];
    const fileExtension = file.name.split('.').pop()?.toLowerCase();

    if (!validTypes.includes(file.type) && !['xls', 'xlsx'].includes(fileExtension!)) {
      alert('Only Excel files (.xls, .xlsx) are allowed.');
      event.target.value = ''; // Reset file input
      this.selectedFileName = '';
      return;
    }
  this.selectedFileName = file.name;
  this.selectedFile = file;

  const fileSize = file.size; // In bytes
  this.uploadProgress = 0;
  this.isUploading = true;

  let uploadedBytes = 0;

  const progressInterval = setInterval(() => {
    uploadedBytes += 1024 * 1024; // Simulate 1MB per interval
    this.uploadProgress = Math.min(Math.round((uploadedBytes / fileSize) * 100), 100);

    if (this.uploadProgress >= 100) {
      clearInterval(progressInterval);
      setTimeout(() => {
        this.isUploading = false; 
      }, 500);
    }
  }, 500); // Speed: every 0.5s
}
}

onSave() {
  this.formSubmitted = true; 

  if (this.panelForm.invalid) return;
    const formData = new FormData();

  const vendorData: any = {
    vendorName: this.panelForm.get('vendorName')?.value,
    model: this.panelForm.get('model')?.value
  };
  if (this.isEdit) {
    vendorData.id = this.data.editData.id; 
  }
  formData.append('data', JSON.stringify(vendorData)); 
  if (this.selectedFile) {
    formData.append('file', this.selectedFile);
  }
  console.log(formData)
  if (this.isEdit) {
    vendorData.id = this.data.editData.id;

    this.vendorService.editVendor(formData).subscribe({
      next: (response:any) => {
        if (response.success) {
          this.dialog.open(SuccessmessageComponent, {
            width:'25%',
            height:'auto',
          data:{
            
            flag: true,
            msg: 'Vendor details updated successfully.'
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
       },
      error: (error) => {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: error?.message 
          },
          disableClose: true
        });
      }
    });
  } else {
    this.vendorService.addVendor(formData).subscribe({
      next: (response) => {
        this.setResponseStatusMessage(response);
       
      },
      error: (error) => {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: error?.message
          },
          disableClose: true
        });
      }
    });
  }
}

setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessmessageComponent, {
      width:'25%',
      height:'auto',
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
async delay() {
  await new Promise(resolve => setTimeout(resolve, 2000));
  this.dialog.closeAll();
}
}
