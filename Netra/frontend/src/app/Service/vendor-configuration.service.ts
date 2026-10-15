import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';

@Injectable({
  providedIn: 'root'
})
export class VendorConfigurationService {

  headers:any;
  baseURL:string = `${environment.apiUrl}/vendor`;
  constructor( private readonly httpClient: HttpClient,
    private readonly sharedservice: SharedService)  {}

  ngOnInit(): void {
    this.headers = this.sharedservice.getHeaders(); 
   
}
addVendor(payload:any){
  return this.httpClient.post(`${this.baseURL}/add`,payload,
  {headers:this.headers})
}
editVendor(payload:any){
  return this.httpClient.post(`${this.baseURL}/edit`,payload,
  {headers:this.headers})
}
deleteVendor(payload:any){
  return this.httpClient.post(`${this.baseURL}/delete`,payload,
  {headers:this.headers})
}
listVendor(){
  return this.httpClient.post(`${this.baseURL}/list`,
  {headers:this.headers})
}
}