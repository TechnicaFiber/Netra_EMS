import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';

@Injectable({
  providedIn: 'root'
})
export class TemperatureService {
headersfromshared:any;
// dtsbaseURL:string=`${environment.apiUrl}/dts/all`
avgtempURL:string=`${environment.apiUrl}/dts/temperatureaverage`
zoneURL:string=`${environment.apiUrl}/zone/distance`
maxtempURL:string=`${environment.apiUrl}/dts/temperatureMaximum`
constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }


  ngOnInit(){

    
  this.headersfromshared= this.sharedservice.getHeaders();
  
  // debugger
  // console.log(this.headers);
  
  // console.log(this.avgtempURL);

  }
  getdata(payload:any){ 
    
    return this.httpClient.post(`${this.avgtempURL}`,payload,{headers:this.headersfromshared})
    
  }

  getzoneNameDist(payload:any){
  return this.httpClient.post(`${this.zoneURL}`,payload,{headers:this.headersfromshared})
  }

  getMaxtemp(payload:any){
       return this.httpClient.post(`${this.maxtempURL}`,payload,{headers:this.headersfromshared})
  }

}
