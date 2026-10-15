import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class ForgotpasswordService {

  headers:any
  baseURL:string = `${environment.apiUrl}`
  forgotpassword:string=`${environment.apiUrl}/forgetpassword`
  changepassword:string=`${environment.apiUrl}/changepassword`
  private emailsubject = new BehaviorSubject<string>('');
  emails = this.emailsubject.asObservable();

  constructor(private httpClient:HttpClient) { }

  setEmail(email:string){
    this.emailsubject.next(email);
  }

  getforgotpassword(payload:any){
  return this.httpClient.post(`${this.forgotpassword}`,payload,{headers:this.headers})
  }

  getpasswordreset(payload:any){
return this.httpClient.post(`${this.changepassword}`,payload,{headers:this.headers})
  }


}
