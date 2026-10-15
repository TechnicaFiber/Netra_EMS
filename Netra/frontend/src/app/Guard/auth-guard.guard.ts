import { Injectable } from '@angular/core';
import {  CanActivate,
  CanLoad,
  CanActivateChild,
  Route,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlSegment,
  UrlTree,
  Router } from '@angular/router';
import { Observable } from 'rxjs';
import { LoginService } from '../Service/login.service';
import { NgToastService } from 'ng-angular-popup';

@Injectable({
  providedIn: 'root'
})
export class AuthGuardGuard implements CanActivate ,CanActivateChild {
 constructor(private router: Router) {}
 

  // 🔐 Common Login Check
  private checkLogin(): boolean | UrlTree {
    const token = localStorage.getItem('token');

    if (token) {
      return true;
    }

    return this.router.createUrlTree(['/login']);
  }

  // 🔐 For normal routes
  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean | UrlTree {
    return this.checkLogin();
  }

  // 🔐 For lazy loaded modules
  canLoad(
    route: Route,
    segments: UrlSegment[]
  ): boolean | UrlTree {
    return this.checkLogin();
  }
   canActivateChild(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): boolean | UrlTree {
    return this.checkLogin();
  }
}
  
  

