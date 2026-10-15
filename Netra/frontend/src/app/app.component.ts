import { Component, NgZone, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { HealthCheckService } from './Service/health-check.service';
import { interval } from 'rxjs';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit {
    serverDown = false;
  title = 'DTS';
  logoutChannel = new BroadcastChannel('auth-channel');
  constructor(public router: Router,private healthService: HealthCheckService,
     private ngZone: NgZone
  ) {}
  ngOnInit(): void {
 setInterval(() => {

    const token = localStorage.getItem('token');

    if (!token && !this.isLoginPage()) {
      this.ngZone.run(() => {
        this.router.navigate(['/login']);
      });
    }

  }, 1000);
   this.logoutChannel.onmessage = (event) => {
    if (event.data === 'logout') {
      this.forceLogout();
    }
  };

  // Storage event (wakes background tabs)
  window.addEventListener('storage', (event) => {
    if (event.key === 'logout-event') {
      this.forceLogout();
    }
  });

  


//  interval(5000).subscribe(() => {
//       this.healthService.checkServer().subscribe({
//         next: () => {
//           this.serverDown = false;
//         },
//         error: () => {
//           this.serverDown = true;
//         }
//       });
//     }); 
interval(5000).subscribe(() => {

    const token = localStorage.getItem('token');

    // 🔐 If logged in → check session
    if (token && !this.isLoginPage()) {
      this.healthService.checkServer().subscribe({
        next: () => {
          this.serverDown = false;
        },
        error: (err) => {
          if (err.status === 401) {
            this.forceLogout(); // session expired
          } else {
            this.serverDown = true; // server down
          }
        }
      });
    }
 // 🔓 If NOT logged in → call handshake
    else if (!token && this.isLoginPage()) {
      this.healthService.checkHandshake().subscribe({
        next: (res:any) => {
 if (res.success) {
      this.serverDown = false; 
    } else {
      this.serverDown = true;  
    }
        },
        error: () => {
          this.serverDown = true;
        }
      });
    }

  });
   
}

forceLogout() {

  this.ngZone.run(() => {

    localStorage.removeItem('token');
    localStorage.removeItem('roleId');

    this.router.navigateByUrl('/login');

  });

}
  isLoginPage(): boolean {
    const url = this.router.url;
 return (
    url === '/' ||
    url.startsWith('/login') ||
    url.startsWith('/forgot-password') ||
    url.startsWith('/validation')    
  );  }
}
