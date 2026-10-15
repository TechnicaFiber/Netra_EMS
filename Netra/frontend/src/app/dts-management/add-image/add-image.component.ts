import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ImageuploadService } from 'src/app/Service/imageupload.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-add-image',
  templateUrl: './add-image.component.html',
  styleUrls: ['./add-image.component.scss']
})
export class AddImageComponent implements OnInit {
  
  @Output() savebtnClicked = new EventEmitter<any>();
  imageUrl: any;
  selectedFileName: any;
  uploadProgress: any;
  selectedFiles:any;
  parentId:any
  isEdit:boolean=false;
  apiUrl=environment.apiUrl
fileErrorMessage: string = '';
originalImageUrl: any = null;
originalFileName: string = '';

  constructor(private readonly dialog:MatDialog ,@Inject(MAT_DIALOG_DATA) public data: any,
  private readonly dtsService:DtsManagementService,
private readonly imageUploadService:ImageuploadService){
  }
  ngOnInit(): void {
    console.log(this.data);
    this.isEdit = this.data.type === 'edit';
    this.setDefaultValues();

    if (this.isEdit && this.data.imageUrl) {
        this.originalImageUrl = this.data.imageUrl;   
  this.originalFileName = this.selectedFileName;
      const fullImageUrl = this.data.imageUrl.startsWith('/')
        ? `${environment.imageUrl}${this.data.imageUrl}`
        : this.data.imageUrl;

      const urlParts = fullImageUrl.split('/');
      const fileName1 = urlParts[urlParts.length - 1];
      const fileName = fileName1.replace(/-\d+(?=\.\w+$)/, '');
      fetch(fullImageUrl)
        .then(response => {
          if (!response.ok) {
            throw new Error(`Network response was not ok. Status: ${response.status}`);
          }
          return response.blob();
        })
        .then(blob => {
          const file = new File([blob], fileName, { type: 'image/png' });
          this.selectedFiles = file;
          this.selectedFileName = file.name;
        })
        .catch(error => console.error('Error fetching existing image:', error));
    }
     else {
      this.imageUrl = this.selectedFiles;
    }
}

imageDetails = new FormGroup({
  name: new FormControl('', Validators.required),
  height:new FormControl(''),
  width:new FormControl(''),

  backgroundColor: new FormControl('#ffffff')
});

  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (!file) return;
 const allowedExtensions = ['jpg', 'jpeg', 'png'];
  const ext = file.name.split('.').pop()?.toLowerCase();  
  if (!ext || !allowedExtensions.includes(ext)) {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: 'Invalid file type. Only PNG, JPG, and JPEG are allowed.'
      },
      disableClose: true
    });

    // Reset file input
   
     this.fileErrorMessage = 'Invalid file type. Only PNG, JPG, and JPEG are allowed.';
    this.clearImage();
     if (this.isEdit && this.originalImageUrl) {
    this.imageUrl = this.apiUrl + this.originalImageUrl;
    this.selectedFileName = this.originalFileName || this.originalImageUrl.split('/').pop();
  }
    return;
  }

    this.imageUrl = URL.createObjectURL(file);
    this.selectedFileName = file.name;
    this.selectedFiles = file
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
      this.imageDetails.get('name')?.setValue(this.data.name);
      this.imageDetails.get('backgroundColor')?.setValue(this.data.backgroundColor);
      this.imageDetails.get('width')?.setValue(this.data.width);
      this.imageDetails.get('height')?.setValue(this.data.height);

    }   
  }
  
  onSaveClick(){
    if (this.imageDetails.invalid) {
      this.imageDetails.markAllAsTouched(); 
      return;
    }
    if(this.isEdit){
      this.onEditPage()
    }
    else{
      this.onAddPage();

    }
  }
  onAddPage(){
    const payload: any = {
      ...this.imageDetails.value,
      height: this.imageDetails.value.height || 650,
      width: this.imageDetails.value.width || 1500
    };
    if (this.data.id !== '') {
      payload.parentId = this.data.id;
    }

    this.dtsService.addPage(payload).subscribe((response:any)=>{
      console.log(response);
      this.parentId=response.pageId;
      if(this.selectedFiles){
        this.onUpload();

      }
      else{
        this.dialog.open(SuccessstatusComponent, {
          width:'25%',
    
    data:{
    flag: true,
    msg: response.message
    },
    disableClose: true
        });
        this.savebtnClicked.emit();
        this.delay();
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
  onEditPage(){
    const payload: any = {
      ...this.imageDetails.value,
      height: this.imageDetails.value.height || 650,
      width: this.imageDetails.value.width || 1500,
      id:this.data.id,
      parentId:this.data.parentId
    };
    console.log(payload)

    this.dtsService.editPage(payload).subscribe((response:any)=>{
      if(this.selectedFiles){
        this.onUpload();

      }
      else{
        this.dialog.open(SuccessstatusComponent, {
          width:'25%',
    
    data:{
    flag: true,
    msg: response.message
    },
    disableClose: true
        });
        this.savebtnClicked.emit();
        this.delay();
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
  onUpload(){

    let payload = {
      file: this.selectedFiles,
      pageId: this.isEdit ? this.data.id: this.parentId

    };
    console.log(payload)
    this.imageUploadService.uploadImage(payload).subscribe((response: any) => {
     
      if(response.success){
        const successMsg = this.isEdit
        ? "Page Updated Successfully"
        : "Page Added Successfully";
        this.dialog.open(SuccessstatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: successMsg
          },
          disableClose: true
        });
        this.savebtnClicked.emit();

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
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg:  error.message
        },
        disableClose: true
      });
    });
  }

  
onDeleteImage() {
  if (this.selectedFiles && !this.data.imageUrl) {
    this.DeleteImage();  
    return;
  }
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this image?',
      heading: 'Delete Image'
    },
    width: '30%',
    disableClose: true
  });

  deletedialogref.componentInstance.confirmClicked.subscribe((response: boolean) => {
    if (response) {
      let payload = {
        pageId: this.data.id
      };

      this.imageUploadService.deleteImage(payload).subscribe(
        (response: any) => {
          if (response.success) {
            const successDialogRef = this.dialog.open(SuccessstatusComponent, {
              width: '25%',
              data: {
                flag: true,
                msg: response.message
              },
              disableClose: true
            });

            setTimeout(() => {
              successDialogRef.close();
              this.imageUrl = null;
              this.selectedFiles = null;
              this.selectedFileName = null;
              this.data.imageUrl = null;
            }, 1500);
          } else {
            this.dialog.open(FailurestatusComponent, {
              width: '25%',
              data: { flag: true, msg: response.message },
              disableClose: true
            });
          }
        },
        (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '25%',
            data: { flag: true, msg: error.message },
            disableClose: true
          });
        }
      );
    }
  });
}

  async delay() {
    await new Promise(resolve => setTimeout(resolve, 1500));
    this.dialog.closeAll();
  }
    onCancel(){
      this.dialog.closeAll();
    }
    DeleteImage() {
      this.imageUrl = null;
      this.selectedFileName = '';
      this.selectedFiles ="";
    this.data.imageUrl="";
    
      const fileInput = document.getElementById('fileInput') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }
    }
    
    clearImage() {
  this.imageUrl = null;
  this.selectedFileName = '';
  this.selectedFiles = null;


  const fileInput = document.getElementById('fileInput') as HTMLInputElement;
  if (fileInput) {
    fileInput.value = '';
  }
}

}
