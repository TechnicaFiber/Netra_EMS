import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';

@Injectable({
  providedIn: 'root'
})
export class ReportsService {
  headersfromshared:any;
  dtstempURL:string=`${environment.apiUrl}/report/dtsdetailcount`
  alarmtypeURL:string=`${environment.apiUrl}/report/dtsalarmtype`
  channelstatusURL:string=`${environment.apiUrl}/report/channelalarmtype`
  zonestatusURL:string=`${environment.apiUrl}/report/zonealarmtype`
  dtsalarmURL :string =`${environment.apiUrl}/report/dtsalarmstatus`
  channelalarmstatusURL:string =`${environment.apiUrl}/report/channelalarmstatus`
  zonealarmstatusURL:string =`${environment.apiUrl}/report/zonealarmstatus`
  zonelistURL:string =`${environment.apiUrl}/zone/list`
  alarmListURL:string = `${environment.apiUrl}/report/alarmtypepiechart`
  alarmStatus:string = `${environment.apiUrl}/report/filter/alarmStatus`
  alarmType:string = `${environment.apiUrl}/report/filter/alarmType`
  filterApply:string=`${environment.apiUrl}/report/alarmCount`
  temperatureApply:string=`${environment.apiUrl}/report/maximumtemperature`
    avgTemp:string=`${environment.apiUrl}/report/averagetemperature`

  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }
  
  ngOnInit(){
    this.headersfromshared= this.sharedservice.getHeaders();
  }

  getdata(){ 
    return this.httpClient.post(`${this.dtstempURL}`,{headers:this.headersfromshared})
  }

  getalarmtype(){
    return this.httpClient.post(`${this.alarmtypeURL}`,{headers:this.headersfromshared})
  }

  getchannelalarm(payload:any){
    return this.httpClient.post(`${this.channelstatusURL}`,payload,{headers:this.headersfromshared})
  }

  getzonealarm(payload:any){
    return this.httpClient.post(`${this.zonestatusURL}`,payload,{headers:this.headersfromshared})
  }

  getdtsalarm(){
return this.httpClient.post(`${this.dtsalarmURL}`,{hearders:this.headersfromshared})
  }

  getchannelalarmstatus(payload:any){
return this.httpClient.post(`${this.channelalarmstatusURL}`,payload,{headers:this.headersfromshared})
  }

  getzonealarmstatus(payload:any){
    return this.httpClient.post(`${this.zonealarmstatusURL}`,payload,{headers:this.headersfromshared})

  }

  getZoneURL(payload:any){
     return this.httpClient.post(`${this.zonelistURL}`,payload,{headers:this.headersfromshared})
  }

  getAlarmPie(payload:any){
     return this.httpClient.post(`${this.alarmListURL}`,payload,{headers:this.headersfromshared})
  }

getAlarmStatus(payload:any){
       return this.httpClient.post(`${this.alarmStatus}`,payload,{headers:this.headersfromshared})

}

getALarmType(payload:any){
       return this.httpClient.post(`${this.alarmType}`,payload,{headers:this.headersfromshared})

}
applyClick(payload:any){
       return this.httpClient.post(`${this.filterApply}`,payload,{headers:this.headersfromshared})

}
tempearureApply(payload:any){
       return this.httpClient.post(`${this.temperatureApply}`,payload,{headers:this.headersfromshared})

}
averageTemperatureApply(payload:any){
       return this.httpClient.post(`${this.avgTemp}`,payload,{headers:this.headersfromshared})

}
}
