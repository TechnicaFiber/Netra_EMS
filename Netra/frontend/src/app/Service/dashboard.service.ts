import { HttpClient } from '@angular/common/http';
import { Injectable, OnInit } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DashboardService implements OnInit {
  headers:any;
  baseURL:string = `${environment.apiUrl}`;
  individualAlarmData:any
  private individualAlarmDataSubject: BehaviorSubject<any> = new BehaviorSubject<any>(null);
  public individualAlarmData$: Observable<any> = this.individualAlarmDataSubject.asObservable();
  constructor( private readonly httpClient: HttpClient,
    private readonly sharedservice: SharedService)  {}

    ngOnInit(): void {
      this.headers = this.sharedservice.getHeaders(); 
     }
     getDtsList(){
      return this.httpClient.post(`${this.baseURL}/dts/dashboard`,{headers:this.headers})    
    }
    getDtsAlarmList(){
      return this.httpClient.post(`${this.baseURL}/alarm/dashboard`,{headers:this.headers})    
    }
    getDTSDetails(payload?:any){
      return this.httpClient.post(`${this.baseURL}/alarm/details`,payload,{headers:this.headers})    


    }

    getChannelCoordinates(payload?:any){
      return this.httpClient.post(`${this.baseURL}/page/dashboard`,payload,{headers:this.headers})    

    }
    getTemperatureData(payload?:any){
      return this.httpClient.post(`${this.baseURL}/line/temperature`,payload,{headers:this.headers})    

    }
  
    setIndividualAlarmData(data: any) {
      this.individualAlarmDataSubject.next(data);
    }
  
    getIndividualAlarmData(): any {
      return this.individualAlarmData;
    }
}
