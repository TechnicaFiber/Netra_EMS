import { Component } from '@angular/core';

@Component({
  selector: 'app-password',
  templateUrl: './password.component.html',
  styleUrls: ['./password.component.scss']
})
export class PasswordComponent {
  passwordFieldType: string = 'password';
  cnfpasswordFieldType:string = 'password'

  togglePasswordVisibility() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
}
toggleconfirmPassword(){
  this.cnfpasswordFieldType = this.cnfpasswordFieldType ==='cnfpassword' ? 'text':'cnfpassword';
}

}
