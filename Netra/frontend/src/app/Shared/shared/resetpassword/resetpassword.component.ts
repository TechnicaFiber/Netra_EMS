import { Component, Inject } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { UserManagementService } from 'src/app/Service/user-management.service';
import { SuccessstatusComponent } from '../successstatus/successstatus.component';
import { FailurestatusComponent } from '../failurestatus/failurestatus.component';
import { passwordPattern } from '../constants';
@Component({
  selector: 'app-resetpassword',
  templateUrl: './resetpassword.component.html',
  styleUrls: ['./resetpassword.component.scss']
})
export class ResetpasswordComponent {
  passwordFieldType: string = 'password';
  password: string = '';
  passwordMismatchError:boolean=false;
  hide: boolean = true;
  visible: boolean = true;

  constructor(@Inject(MAT_DIALOG_DATA) public data: any,
  private userService:UserManagementService,
  private readonly dialog:MatDialog) {
   }

  userInfo = new FormGroup({
    emailid:new FormControl(''),
    newpassword:new FormControl('',[Validators.required,Validators.pattern(passwordPattern)]),
    confirmpassword:new FormControl('',[Validators.required,Validators.pattern(passwordPattern)])


  })


togglePasswordVisibility(inputField: HTMLInputElement) {
  inputField.type = inputField.type === 'password' ? 'text' : 'password';
}
onResetClick(){
  if (this.userInfo.invalid) {
    this.userInfo.markAllAsTouched();  
    return;
  }
    const newPassword = this.userInfo.get('newpassword')?.value;
    const confirmPassword = this.userInfo.get('confirmpassword')?.value;
    if (newPassword === confirmPassword) {
      this.passwordMismatchError = false; // Reset the error
let payload={
  id:this.data.id,
  newPassword:newPassword
}
console.log(payload)
  this.userService.passwordReset(payload).subscribe((response:any)=>{
this.setResponseStatusMessage(response)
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
  })  
   
  }
  else{
    this.passwordMismatchError=true;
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
  myFunction() {
    this.hide = !this.hide;
  }
  eyeToggle(){
    this.visible = !this.visible;

  }
}
