import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { UserManagementService } from 'src/app/Service/user-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { phonePattern ,emailPattern, passwordPattern} from 'src/app/Shared/shared/constants';
import { ImageuploadService } from 'src/app/Service/imageupload.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
@Component({
  selector: 'app-updateuser',
  templateUrl: './updateuser.component.html',
  styleUrls: ['./updateuser.component.scss']
})
export class UpdateuserComponent implements OnInit{
  userInfo!: FormGroup;
  roles: { id: number, roleName: string }[] = [];
    passwordFieldType: string = 'password';
  isEdit:boolean=false;
  title: string | undefined;
  hide: boolean = true;
  displayImageName:any;
  mandatoryFieldsError: boolean = false;
  isRoleAdmin: boolean = false;
  @Output() saveClicked = new EventEmitter<any>();
  roleName: any;
  imageUrl: any;
  selectedFileName: any;
  selectedFiles:any;
  uploadProgress: any;
  apiUrl=environment.apiUrl

userid:any
  constructor(private userService:UserManagementService,private imageservice:ImageuploadService,
   @Inject(MAT_DIALOG_DATA) public data: any,
   private readonly dialog:MatDialog,private httpClient :HttpClient
    ){}
  ngOnInit(): void {
    console.log(this.data)

    this.isEdit = this.data.type == 'edit';
  
    this.GetRoles();
    this.userInfo = new FormGroup({
      userName: new FormControl('', Validators.required),
      employeeId: new FormControl('', Validators.required),
      email: new FormControl('', [Validators.required, Validators.pattern(emailPattern)]),
      role: new FormControl('', Validators.required),
      phoneNumber: new FormControl('', [Validators.required, Validators.pattern(phonePattern)]),
      image: new FormControl(''),
emailAccess: new FormControl(false)
    });
  
    if (!this.isEdit) {
      this.userInfo.addControl('password', new FormControl('', [Validators.required, Validators.pattern(passwordPattern)]));
    }
    this.setDefaultValues();
    if (this.isEdit && this.data.editData.image) {
      const fullImageUrl = this.data.editData.image.startsWith('/')
        ? `${environment.imageUrl}${this.data.editData.image}`
        : this.data.editData.image;

      const urlParts = fullImageUrl.split('/');
      const fileName = urlParts[urlParts.length - 1];
  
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

      extractFileName(path: string): string {
        const parts = path.split('/');
        return parts[parts.length - 1]; 
    }
   
 
  
  togglePasswordVisibility() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
}
  changeRole(e: any) {
    const selectedRole = e.target.value;
    this.userInfo.get('role')?.setValue(selectedRole, { onlySelf: true });
  }
  
  GetRoles(){
    this.userService.GetRole({edit:this.isEdit}).subscribe((response:any) =>{
      this.roles = response.message.data;

      if (!this.isRoleAdmin) {
        this.roles = this.roles.filter((role: any) => role.roleName.toLowerCase() !== 'admin');
      }

    
    });
  }
  private setDefaultValues() {
    if (this.isEdit) {
      this.title = "Edit User";
      this. roleName = this.data.editData.role;
      this.userInfo.get('userName')?.setValue(this.data.editData.userName);
      this.userInfo.get('email')?.setValue(this.data.editData.email);
      this.userInfo.get('employeeId')?.setValue(this.data.editData.employeeId);
      this.userInfo.get('phoneNumber')?.setValue(this.data.editData.phoneNumber);
      this.userInfo.get('role')?.setValue(this.data.editData.role);
      this.userInfo.get('password')?.setValue(this.data.editData.password);
      this.userInfo.get('image')?.setValue(this.data.editData.image)
this.userInfo.get('emailAccess')?.setValue(this.data.editData.emailAccess)
    
      if (this.roleName === 'admin') {
        this.isRoleAdmin = true;
        this.userInfo.get('role')?.disable(); 
      }
    }
    else {
      this.title = "Add User";
    }
  }

  onSave(){
    if (this.userInfo.invalid) {
      this.userInfo.markAllAsTouched(); 
      return;
    }
  
    this.isEdit ? this.onEditUser() : this.onAddUser();
  }

  onEditUser() {
    const updatedFields: any = { id: this.data.editData.id };
    let shouldUpdate = false;
    Object.keys(this.userInfo.controls).forEach((key) => {
      const newValue = this.userInfo.get(key)?.value;
      const oldValue = this.data.editData[key];
  
      if (key === 'role' && newValue !== oldValue) {
        const selectedRole = this.roles.find(role => role.roleName === newValue);
        if (selectedRole) {
          updatedFields['roleId'] = selectedRole.id;
          shouldUpdate = true;
        }
      }else if (newValue !== oldValue) {
        updatedFields[key] = key === 'phoneNumber' ? newValue?.toString() : newValue;
        shouldUpdate = true;
      }
    });
  if(shouldUpdate){
    this.userService.userEdit(updatedFields).subscribe(
      (response: any) => {
        if (response.success) {
          if (this.selectedFiles) {
            this.UploadImage();
          } else {
            this.setResponseStatusMessage(response);
          }
        } else {
          this.dialog.open(FailurestatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: response.message,
            },
            disableClose: true,
          });
          this.saveClicked.emit();
        }
      },
      (error) => {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: error.message,
          },
          disableClose: true,
        });
      }
    );
  }
  else if (this.selectedFiles) {
    this.UploadImage();
  }
   
  }
 
  onDeleteImage(): void {
    let  payload={
      userId:  this.data.editData.id

    }
    if (this.selectedFiles && !this.data.editData.image) {
      this.clearImage();  
      return;
    }
    if (this.data.editData?.id && this.data.editData.image) {
      const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
        data: {
          msg: 'Are you sure you want to delete this profile image?',
          heading: 'Delete Image'
        },
        width: '30%',
        disableClose: true
      });
  
      deletedialogref.componentInstance.confirmClicked.subscribe((response: boolean) => {
        if (response) {
this.imageservice.deleteImage(payload).subscribe((response:any)=>{
  if(response.success){
    const successDialogRef =    this.dialog.open(SuccessstatusComponent, {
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
      this.data.editData.image = null;
    }, 1500);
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
      });
    } else {
      this.clearImage();  
    }
  }
  

  
   clearImage() {
    this.imageUrl = null;
    this.selectedFileName = '';
    this.displayImageName = '';
    this.selectedFiles ="";
  this.data.editData.image=""
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  }
  

  onAddUser(){
    if (!this.selectedFiles && !this.isEdit) { 
      this.loadDefaultImage();
    }
    const selectedRoleName = this.userInfo.get('role')?.value;
    const selectedRole = this.roles.find(role => role.roleName === selectedRoleName);
    if (selectedRole) {
    const selectedRoleId = selectedRole.id;
    const userPayload = {
    userName: this.userInfo.get('userName')?.value,
    employeeId: this.userInfo.get('employeeId')?.value,
    email: this.userInfo.get('email')?.value,
    roleId: selectedRoleId,
    password: this.userInfo.get('password')?.value,
    phoneNumber:  this.userInfo.get('phoneNumber')?.value?.toString(),
    image:this.userInfo.get('image')?.value,
     emailAccess: this.userInfo.get('emailAccess')?.value
  };
  this.userService.userAdd(userPayload).subscribe((response:any)=>
    { 
      console.log(response)  
      this.userid=response.userId;

    if(response.success){
      if(this.selectedFiles){
        this.UploadImage();

      }
      else{
        this.setResponseStatusMessage(response)
       }
    } 
     else{
      this.dialog.open(FailurestatusComponent, {
        width:'25%',
  
  data:{
  flag: true,
  msg: response.message
  },
  disableClose: true
      });
      this.saveClicked.emit();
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
  }
  
  setResponseStatusMessage(response: any) {
    if (response.success) {
      
      this.dialog.open(SuccessstatusComponent, {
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

  myFunction() {
    this.hide = !this.hide;
  }

  async delay() {
    await new Promise(resolve => setTimeout(resolve, 1500));
    this.dialog.closeAll();
  }
  onCancel(){
    this.dialog.closeAll();
  }

  checkMandatoryFields(): boolean {
    return this.userInfo.valid;  
  }
  



onFileSelected(event: any) {
  const file: File = event.target.files[0];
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



 UploadImage(){
let payload = {
  userId: this.isEdit ? this.data.editData.id: this.userid,
  file:this.selectedFiles
}
console.log(payload);

this.imageservice.uploadImage(payload).subscribe((response:any)=>{
  console.log(response);
  if(response.success){
    if(this.isEdit){
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: "User Updated Successfully"
        },
        disableClose: true
      });
    }else{
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: "User Added Successfully"
        },
        disableClose: true
      });
    }
  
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
  }})

  }

  async loadDefaultImage() {
    const defaultImageUrl = '../../../../assets/userpng.png';  
  
    try {
      const response = await this.httpClient.get(defaultImageUrl, { responseType: 'blob' as 'json' }).toPromise();
  
      if (response instanceof Blob) {
        const file = new File([response], 'defaultImage.png', { type: 'image/png' });
        this.selectedFiles = file;
        this.selectedFileName = 'defaultImage.png';
      } else {
        console.error('Response is not a Blob');
      }
    } catch (error) {
      console.error('Error loading default image:', error);
    }
  }
  
  
  
  
  }

  