import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { LogarithmicScale } from 'chart.js';
import { EmptyError } from 'rxjs';
import { ForgotpasswordService } from 'src/app/Service/forgotpassword.service';
import { LoginService } from 'src/app/Service/login.service';
import { emailPattern } from 'src/app/Shared/shared/constants';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { retry, delay } from 'rxjs/operators';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['./forgot-password.component.scss']
})
export class ForgotPasswordComponent  implements OnInit{
  emailValue:any
logoUrl: string = '';
currentIndex = 0;
intervalId: any;
  images: string[] = ['assets/images/default-carousel1.png'];

  @Output() emailEmitter: EventEmitter<string> = new EventEmitter<string>();

  constructor(private fb:FormBuilder , private router:Router, private passwordservice:ForgotpasswordService,
    private readonly dialog:MatDialog,private loginservice:LoginService
  ){
   
  }
  ngOnInit(): void {
this.loadCarouselImages();
  }
 
  emailForm = new FormGroup({
    email: new FormControl('', [Validators.required,Validators.pattern(emailPattern)]),
  });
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
  onSubmit(){
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched(); 
      return;
    }
    this.emailValue = this.emailForm.get('email')?.value
    this.passwordservice.setEmail(this.emailValue);
    let payload={
      email:this.emailValue
    }
    this.passwordservice.getforgotpassword(payload).subscribe(response=>{
      console.log(response);
      this.setResponseStatusMessage(response)
        this.router.navigate(['/validation']);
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
      this.emailForm.reset();
     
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
      this.delay();

    }
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }
 
}
