import { Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LoginService } from 'src/app/Service/login.service';

@Component({
  selector: 'app-signup',
  templateUrl: './signup.component.html',
  styleUrls: ['./signup.component.scss']
})
export class SignupComponent {
  passwordFieldType: string = 'password';
  email = '';
  password = '';

  constructor(private loginservice:LoginService, private router:Router){}

  togglePasswordVisibility() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
}
  signupForm = new FormGroup({
    email: new FormControl('', [Validators.required]),
    password: new FormControl('', [Validators.required]),
    repassword:new FormControl('',[Validators.required])
  });
  onSubmitClick() {
    if (this.signupForm.valid) {
      const payload={
        email:this.signupForm.value.email,
        password:this.signupForm.value.repassword
      }
      this.loginservice.SignUp(payload).subscribe((response:any) => {
        if(response.success){
          this.loginservice.setDataInLocalStorage('token', response.token);
      
          this.router.navigate(['/dashboard'])
        }
      });
    }
}
}
