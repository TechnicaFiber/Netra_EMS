import { Injectable } from '@angular/core';
import {io,Socket} from 'socket.io-client';
import {Observable} from 'rxjs';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class SocketService {

  private socket :any
//   constructor() { 
// this.socket =io('http://localhost:3000')
//   }
//   setupSocketlistner(){
//     this.socket = io(environment.apiUrl);
//     return this.socket.on('connect',(data:any)=>{
//       console.log('Socket Connected Successfully');
      
//     })
//   }
  constructor() {
    this.Socketlistner();
  }

  Socketlistner(){
    console.log("Socket start");
    this.socket = io(environment.socketUrl);
     this.socket.on('systemstate',(data:any)=>{
      console.log(data);
      console.log('connection established');
    });
  }

  socketConnect(){
    if(this.socket){
      return this.socket;
    }
    else{
      console.log('connection restablished');
      this.Socketlistner();
    }
  }


  socketdisconnect(){
    if(this.socket){
      this.socket.disconnect();
      console.log("Socket Disconnected");
      
    }
  }
}
