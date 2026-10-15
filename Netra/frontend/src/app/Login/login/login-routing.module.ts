import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LoginscreenComponent } from './login-screen/login-screen.component';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { OtpValidationComponent } from './otp-validation/otp-validation.component';
import { PasswordComponent } from './password/password.component';


const routes: Routes = [
  {
    path:'',
    component:LoginscreenComponent
  },
  {
    path:'forgot-password',
    component:ForgotPasswordComponent
  },
  {
    path:'validation',
    component:OtpValidationComponent
  },
  {
    path:'password',
    component:PasswordComponent
  }
  
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class LoginRoutingModule { }
