import { Injectable, NgZone } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class SessionserviceService {

 
  logoutChannel = new BroadcastChannel('auth-channel');

  constructor(private router: Router, private ngZone: NgZone,private dialog: MatDialog) {

    this.logoutChannel.onmessage = (event) => {
      if (event.data === 'logout') {
        this.forceLogout();
      }
    };
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('roleId');
localStorage.setItem('logout-event', Date.now().toString());
this.dialog.closeAll();
    this.logoutChannel.postMessage('logout');
    this.router.navigateByUrl('/login');
  }

  forceLogout() {
    this.ngZone.run(() => {
      localStorage.removeItem('token');
      localStorage.removeItem('roleId');

      this.router.navigateByUrl('/login');
    });
  }
}
