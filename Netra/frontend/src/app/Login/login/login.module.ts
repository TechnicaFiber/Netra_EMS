import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { LoginRoutingModule } from './login-routing.module';
import {  LoginscreenComponent } from './login-screen/login-screen.component';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ForgotPasswordComponent } from './forgot-password/forgot-password.component';
import { OtpValidationComponent } from './otp-validation/otp-validation.component';
import { PasswordComponent } from './password/password.component';

@NgModule({
  declarations: [
    LoginscreenComponent,
    ForgotPasswordComponent,
    OtpValidationComponent,
    PasswordComponent,
  ],
  imports: [
    CommonModule,
    LoginRoutingModule,
    SharedModule,FormsModule,
    ReactiveFormsModule
  ]
})
export class LoginModule { }
