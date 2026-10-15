import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class AlarmService {

  headers:any
  userbaseURL:string=`${environment.apiUrl}/user/list`
  alarmzoneURL:string=`${environment.apiUrl}/zone/zonedetail`
  systemstatusURL:string=`${environment.apiUrl}/alarm/systemstates`
  alarmlistURl:string =`${environment.apiUrl}/alarm/list`
  acknowledgeURl:string =`${environment.apiUrl}/alarm/timeline/add`
  baseURL:string = `${environment.apiUrl}`;

  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }

  getUserList(payload:any={}){
    return this.httpClient.post(`${this.userbaseURL}`,payload,{headers:this.headers})    
  }

  getalarmzone(payload:any){
      return this.httpClient.post(`${this.alarmzoneURL}`,payload,{headers:this.headers})
  }

  getSystemStatus(payload:any){
    return this.httpClient.post(`${this.systemstatusURL}`,payload,{headers:this.headers})

  }

  getAlarmlist(payload:any){
    return this.httpClient.post(`${this.alarmlistURl}`,payload,{headers:this.headers})

  }

  getAcknowledgeBtn(payload:any){
    return this.httpClient.post(`${this.acknowledgeURl}`,payload,{headers:this.headers})
  }
  getHistoryData(payload:any={}){
    return this.httpClient.post(`${this.baseURL}/alarm/history`,payload,{headers:this.headers})    
  }
}
