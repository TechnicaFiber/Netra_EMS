import { Component, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { LoginService } from 'src/app/Service/login.service';
import { emailPattern } from 'src/app/Shared/shared/constants';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { environment } from 'src/environment/environment';
import { retry, delay } from 'rxjs/operators';
@Component({
  selector: 'app-login-screen',
  templateUrl: './login-screen.component.html',
  styleUrls: ['./login-screen.component.scss']
})
export class LoginscreenComponent implements OnInit {
  passwordFieldType: string = 'password';
  email = '';
  password = '';
  // images: string[] = [];
  images: string[] = ['assets/images/default-carousel1.png'];
  logoUrl: string = '';
currentIndex = 0;
intervalId: any;
  constructor(private loginservice:LoginService, private router:Router,
    private readonly dialog:MatDialog
  ){}
  loginForm = new FormGroup({
    email: new FormControl('', [Validators.required,Validators.pattern(emailPattern)]),
    password: new FormControl('', [Validators.required])
  });

ngOnInit(): void {
  // localStorage.clear();  
const token = localStorage.getItem('token');

  if (token) {

    localStorage.removeItem('token');
    localStorage.removeItem('roleId');

    localStorage.setItem('logout-event', Date.now().toString());

    const logoutChannel = new BroadcastChannel('auth-channel');
    logoutChannel.postMessage('logout');

  }
   this.loadCarouselImages();
   this.loadLogoIcon();
}
// loadLogoIcon() {
//   this.loginservice.getLogoIcon().subscribe({
//     next: (res: string[]) => {

//       if (res && res.length > 0) {

//         const logoFileName = res[0];

//         this.logoUrl = `${environment.imageUrl}/uploads/login_image/${logoFileName}`;

//         console.log('Logo URL:', this.logoUrl);
//       }
//     },
//     error: (err) => {
//       console.error('Logo API error', err);
//     }
//   });
// }
// loadCarouselImages() {
//   this.loginservice.getCarouselImages().subscribe({
//     next: (res: string[]) => {
// console.log('API Response:', res);
//       this.images = res.map(imageName =>
//         `${environment.imageUrl}/uploads/carousel_image/${imageName}`
//       );
// console.log('Final Images:', this.images);

//       if (this.images.length > 0) {
//         this.startCarousel();
//       }
//     },
//     error: (err) => {
//       console.error('Failed to load images', err);
//     }
//   });
// }

loadLogoIcon() {
  this.loginservice.getLogoIcon()
    .pipe(
      retry({
        count: 5,          // retry 5 times
        delay: 2000        // wait 2 seconds between retries
      })
    )
    .subscribe({
      next: (res: string[]) => {
        if (res && res.length > 0) {
          const logoFileName = res[0];
          this.logoUrl = `${environment.imageUrl}/uploads/login_image/${logoFileName}`;
          console.log('Logo URL:', this.logoUrl);
        }
      },
      error: (err) => {
        console.error('Logo API failed after retries', err);
      }
    });
}
// loadCarouselImages() {
//   this.loginservice.getCarouselImages()
//     .pipe(
//       retry({
//         count: 5,
//         delay: 2000
//       })
//     )
//     .subscribe({
//       next: (res: string[]) => {
//         this.images = res.map(imageName =>
//           `${environment.imageUrl}/uploads/carousel_image/${imageName}`
//         );

//         if (this.images.length > 0) {
//           this.startCarousel();
//         }
//       },
//       error: (err) => {
//         console.error('Carousel API failed after retries', err);
//       }
//     });
// }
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
  isSubmitting:boolean = false;
  login(){
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched(); 
      return;
    }
    if(this.loginForm.valid && !this.isSubmitting){
      this.isSubmitting = true
   this.loginservice.Login(this.loginForm.value).subscribe(response=>{
  if(response.success){
    this.loginservice.setDataInLocalStorage('token', response.token);
    this.loginservice.setDataInLocalStorage('roleId',response.roleId);
        this.router.navigate(['/dashboard'])
  }
 
 
},
(error) => {
  this.isSubmitting= false
  this.dialog.open(FailurestatusComponent, {
    width: '25%',
    data: {
      flag: true,
      msg: error.message
    },
  });
  this.loginForm.reset();
  this.removeFieldFocus();
})
    }
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }
 
  removeFieldFocus() {
    setTimeout(() => {
      const passwordField = document.querySelector('input[formControlName="password"]') as HTMLInputElement;
      if (passwordField) {
        passwordField.blur(); 
      }
    }, 0);
  }
  ngOnDestroy() {
  if (this.intervalId) {
    clearInterval(this.intervalId);
  }}
}
