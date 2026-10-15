import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class SharedService {
  // @Input roleId;

  roleId:any;
  headers:any;
  userId:any;
  userName:any;
  private selectedChannelId:any
  dtsbaseURL:string=`${environment.apiUrl}/dts/list`
  baseURL:string=`${environment.apiUrl}/user/info`
  channelURl:string=`${environment.apiUrl}/channel/list`
  resetpwduser:string=`${environment.apiUrl}/user/password`
  resetAll:string=`${environment.apiUrl}/dts/resetcontrol`
  dtsInfo:string=`${environment.apiUrl}/dts/info`
  private locateDataSource = new BehaviorSubject<any>(null);
  locateData$ = this.locateDataSource.asObservable();
  private alarmClearedSubject = new Subject<void>();
  alarmCleared$ = this.alarmClearedSubject.asObservable()
  constructor(private httpClient:HttpClient) { }
  getToken() {
    const token: any = localStorage.getItem('token');
    return token;
  }
  getroleId(){
    this.roleId = localStorage.getItem('roleId')
    return this.roleId;
  }
  getUserId(){
    this.userId = localStorage.getItem('userId')
    return this.userId;;
  }
  getUserName(){
    this.userName=localStorage.getItem('userName')
    return this.userName
  }
  getHeaders() {
    const headers = new HttpHeaders({
      token: this.getToken(),
      'Content-Type': 'application/json',
    });
    return headers;
  }

  getDTSlist(){
    return this.httpClient.post(`${this.dtsbaseURL}`,{headers:this.headers})
  }
  getChannellist(payload:any){
    return this.httpClient.post(`${this.channelURl}`,payload,{headers:this.headers})
  }

getUserinfo(){
return this.httpClient.post(`${this.baseURL}`,{headers:this.headers})
  }

  getUser(payload:any){
    return this.httpClient.post(`${this.baseURL}`,payload,{headers:this.headers})
      }

  resetuserpwd(payload:any){
    return this.httpClient.post(`${this.resetpwduser}`,payload,{headers:this.headers})
  }

  setSelectedChannelId(channelId:any){
     this.selectedChannelId = channelId 
     console.log(this.selectedChannelId);
     
  }
  getselectedChannelId(){
    return this.selectedChannelId
  }

  getresetAll(payload:any){
  return this.httpClient.post(`${this.resetAll}`,payload,{headers:this.headers})
  }

  getDtsinfo(payload:any){
    return this.httpClient.post(`${this.dtsInfo}`,payload,{headers:this.headers})
  }

  private dtsIDSource = new BehaviorSubject<number>(0);
  currentDtsID = this.dtsIDSource.asObservable();
  
  setDtsIDViewProfile(id:number){
    this.dtsIDSource.next(id);
  }
 

  setLocateData(data: any) {
    this.locateDataSource.next(data);
  }
  notifyAlarmCleared() {
    this.alarmClearedSubject.next();
  }
}
