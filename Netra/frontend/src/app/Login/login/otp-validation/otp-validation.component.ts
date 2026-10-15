import { Component, Input } from '@angular/core';
import { FormBuilder, FormGroup,Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { ForgotpasswordService } from 'src/app/Service/forgotpassword.service';
import { passwordPattern } from 'src/app/Shared/shared/constants';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';
import { retry, delay } from 'rxjs/operators';
import { LoginService } from 'src/app/Service/login.service';
@Component({
  selector: 'app-otp-validation',
  templateUrl: './otp-validation.component.html',
  styleUrls: ['./otp-validation.component.scss']
})
export class OtpValidationComponent {
 otppassword:FormGroup;
 passwordFieldType = 'password';
cnfpasswordFieldType ='password';
email:string=''
otp:any
pass:any
cnfpass:any
  images: string[] = ['assets/images/default-carousel1.png'];
  logoUrl: string = '';
currentIndex = 0;
intervalId: any;

  constructor(private router:Router, private fb:FormBuilder, private passwordservice:ForgotpasswordService,
    private loginservice:LoginService,
    private readonly dialog:MatDialog){
  this.otppassword = this.fb.group({
    otp:['',Validators.required],
    password:['',[Validators.required,Validators.pattern(passwordPattern)]],
    cnfpassword:['']
  },{validator:this.passwordMatchValidator})
  }



ngOnInit(){
  this.passwordservice.emails.subscribe(emailresponse=>{
  this.email= emailresponse;
  console.log(this.email);
  })
  this.loadCarouselImages();
 }
     loadCarouselImages() {
       this.loginservice.getCarouselImages()
         .pipe(
           retry({
             count: 5,
             delay: 2000
           })
         )
         .subscribe({
           next: (res: string[]) => {
     
             if (res && res.length > 0) {
               // Replace default image completely
               this.images = res.map(imageName =>
                 `${environment.imageUrl}/uploads/carousel_image/${imageName}`
               );
             }
     
             this.currentIndex = 0; // reset carousel index
             this.startCarousel();
           },
           error: (err) => {
             console.error('Carousel API failed after retries', err);
     
             // Keep default image only if API fails
             this.images = ['assets/images/default-carousel1.png'];
             this.currentIndex = 0;
             this.startCarousel();
           }
         });
     }
     startCarousel() {
       this.intervalId = setInterval(() => {
         this.currentIndex =
           (this.currentIndex + 1) % this.images.length;
       }, 3000);
     }

  togglePasswordVisibility() {
    this.passwordFieldType = this.passwordFieldType === 'password' ? 'text' : 'password';
}
toggleconfirmPassword(){
  this.cnfpasswordFieldType = this.cnfpasswordFieldType ==='password' ? 'text':'password';
}

passwordMatchValidator(formGroup:FormGroup){
const password = formGroup.get('password')?.value;
const confirmPassword = formGroup.get('cnfpassword')?.value;
    if (password !== confirmPassword) {
      formGroup.get('cnfpassword')?.setErrors({ passwordMismatch: true });
    } else {
      formGroup.get('cnfpassword')?.setErrors(null)
    }
}


onSubmit(){
  if (this.otppassword.invalid) {
    this.otppassword.markAllAsTouched(); 
    return;
  }
   this.otp = this.otppassword.get('otp')?.value
   this.pass =  this.otppassword.get('password')?.value
   this.cnfpass = this.otppassword.get('cnfpassword')?.value

   console.log(this.otp,this.pass,this.cnfpass,this.email);

   let payload = {
    email:this.email,
    otp:this.otp,
    newpassword:this.cnfpass
   }
   console.log(payload);
   
this.passwordservice.getpasswordreset(payload).subscribe((response:any)=>{
  this.setResponseStatusMessage(response)
  if(response){
    console.log(response,"Success");
   this.setResponseStatusMessage(response)
  }
 
},
(error) => {
  this.dialog.open(FailurestatusComponent, {
    width: '25%',
    data: {
      flag: true,
      msg: error.message
    },
    disableClose: true
  });
  this.otppassword.reset()
  
})
  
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
    this.delay().then(()=>{
      this.router.navigate([''])
    });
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
  await new Promise(resolve => setTimeout(resolve, 1500));
  this.dialog.closeAll();
}



}
