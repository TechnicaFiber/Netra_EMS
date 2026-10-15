import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { SharedService } from './shared.service';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class RoomtableService {
  headersfromshared:any
  roomtableAPI:string=`${environment.apiUrl}/room/table`
  dtsdataAPI:string=`${environment.apiUrl}/room/table/dts`

  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }
  
  ngOnInit(){
    this.headersfromshared= this.sharedservice.getHeaders();
  }

  getroomtabledata(payload?:any){
    return this.httpClient.post(`${this.roomtableAPI}`,payload,{headers:this.headersfromshared})
  }

  getdtsdata(){
    return this.httpClient.post(`${this.dtsdataAPI}`,{headers:this.headersfromshared})
  }
  
}
