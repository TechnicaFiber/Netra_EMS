import { Component } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, FormsModule, Validators } from '@angular/forms';
import { SharedService } from 'src/app/Service/shared.service';
import { SuccessstatusComponent } from '../successstatus/successstatus.component';
import { MatDialog } from '@angular/material/dialog';
import { FailurestatusComponent } from '../failurestatus/failurestatus.component';
import { passwordPattern } from '../constants';

@Component({
  selector: 'app-userrestpassword',
  templateUrl: './userrestpassword.component.html',
  styleUrls: ['./userrestpassword.component.scss']
})
export class UserrestpasswordComponent {
  id:any
  oldPwd:any=''
  newPwd:any=''
  confrmpwd:any=''
  passwordsmatch:boolean = true
  passwordFieldType: string = 'password';
  hide: boolean = true;
  showOldPassword = false;
  showNewPassword = false;
  showConfirmPassword = false;

  constructor(private shared:SharedService,private readonly dialog:MatDialog){
this.getuserinfo();

  }

  resetpassword = new FormGroup(
    {
          oldPswd: new FormControl('', [Validators.required]),

      newPswd: new FormControl('', [
        Validators.required,
        Validators.pattern(passwordPattern)
      ]),
      repassword: new FormControl('', Validators.required)
    },
    { validators: this.passwordMatchValidator }
  );
  togglePasswordVisibility(field: string) {
    if (field === 'oldPswd') this.showOldPassword = !this.showOldPassword;
    if (field === 'newPswd') this.showNewPassword = !this.showNewPassword;
    if (field === 'repassword') this.showConfirmPassword = !this.showConfirmPassword;
  }
myFunction() {
  this.hide = !this.hide;
}
passwordMatchValidator(control: AbstractControl) {
  const newPswd = control.get('newPswd')?.value;
  const repassword = control.get('repassword')?.value;

  return newPswd === repassword ? null : { passwordsMismatch: true };
}
userresetpwd(){
  if (this.resetpassword.invalid) {
    this.resetpassword.markAllAsTouched(); 
    return;
  }
 let payload = {
  id: this.id,
  oldPassword: this.resetpassword.value.oldPswd,
  newPassword: this.resetpassword.value.newPswd
};
console.log(payload)
this.shared.resetuserpwd(payload).subscribe((response:any)=>{
  console.log(response);
  if(response.success){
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
else{
  this.dialog.open(FailurestatusComponent, {
    width: '25%',
    data: {
      flag: true,
      msg:response.message
    },
    disableClose: true
  });
  this.delay();
}},
  (error) => {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: error.message
      },
      disableClose: true
    });
    this.delay();

  }
    
)

  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }

  getuserinfo(){
  let body={
    id:null
  }
    this.shared.getUser(body).subscribe((response:any)=>{
console.log(response.message.data);
this.id=response.message.data.id

    })

   
  }

  close(){
    this.dialog.closeAll();
  }

}
