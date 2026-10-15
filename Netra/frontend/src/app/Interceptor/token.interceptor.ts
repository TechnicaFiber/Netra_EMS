import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { SharedService } from '../Service/shared.service';
import { NgToastService } from 'ng-angular-popup';
import { Router } from '@angular/router';

@Injectable()
export class TokenInterceptor implements HttpInterceptor {

  constructor(private sharedservice: SharedService, private router: Router,
    private toaster: NgToastService) {}
 intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> 
  {
    if (request.url.includes('/handshake')) {
    return next.handle(request);
  }

  const token = this.sharedservice.getToken();

  if (token) {
    request = request.clone({
      setHeaders: { token: `${token}` }
    });
  }

    if(token)
    {
      request = request.clone(
        {
          setHeaders : {token : `${token}`}
        }
      );
    }
    // To catch errors do Piping
    return next.handle(request).pipe(
      catchError((err : any)=>
      {
let errorMessage = "Some error occurred";
        if(err instanceof HttpErrorResponse)
        {
          if(err.status === 401)
          {
            this.toaster.warning( 
              {
                detail : "WARNING",
                summary : "User got expired. Please login again!",
                duration : 5000
              }             
            );
            this.router.navigate(['/login']);   
          }
                      errorMessage = err.error?.message || err.message || errorMessage;

        }

        return throwError(()=> new Error(errorMessage));
      })
    );
  }
}
