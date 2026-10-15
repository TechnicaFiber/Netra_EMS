import { HttpClient } from '@angular/common/http';
import { Injectable, OnInit } from '@angular/core';
import { SharedService } from './shared.service';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class UserManagementService implements OnInit {
  headers:any;
  baseURL:string = `${environment.apiUrl}/user`;
  constructor( private readonly httpClient: HttpClient,
    private readonly sharedservice: SharedService)  {}

  ngOnInit(): void {
    this.headers = this.sharedservice.getHeaders(); 
   }

   GetData() {
  
      return this.httpClient.post(`${this.baseURL}/list`,
        { headers: this.headers })    
  }
  GetRole(payload?:any) {
  
    return this.httpClient.post(`${this.baseURL}/roles`,payload,
      { headers: this.headers })    
}
userAdd(userObj:any){
  return this.httpClient.post(`${this.baseURL}/add`,userObj,
  {headers:this.headers})
}
userDelete(userObj:any){
  return this.httpClient.post(`${this.baseURL}/delete`,userObj,
  {headers:this.headers})
}
userEdit(userObj:any){
  return this.httpClient.post(`${this.baseURL}/edit`,userObj,
  {headers:this.headers})
}
passwordReset(userObj:any){
  return this.httpClient.post(`${this.baseURL}/password`,userObj,
  {headers:this.headers})
}

imageupload(userObj:any,){
   return this.httpClient.post(`${this.baseURL}/upload`,userObj,
    {headers:this.headers})
}

// uploadImage(formData: FormData) {
//   const url = `${this.baseURL}/upload`;
//   return this.httpClient.post(url, formData);
// }

}
