import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';

@Injectable({
  providedIn: 'root'
})
export class CameraService {
 headersfromshared:any
  cameraAPI:string=`${environment.apiUrl}/stream`
  roomcameras:string=`${environment.apiUrl}/room/cameras`
  cameraControl:string=`${environment.apiUrl}/camera/control`
  cameraInfo:string=`${environment.apiUrl}/camera/info`
  presetControl:string=`${environment.apiUrl}/camera/preset`
  cameraDevice:string=`${environment.apiUrl}/devicecameramapping`
  baseURL:string = `${environment.apiUrl}`;

  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }

  ngOnInit(){
    this.headersfromshared = this.sharedservice.getHeaders();
  }
  getcamerastatus(payload:any){
    return this.httpClient.post(`${this.cameraAPI}`,payload,{headers:this.headersfromshared})
  }

  getroomcameras(){
     return this. httpClient.post(`${this.roomcameras}`,{headers:this.headersfromshared})
  }

  getcameracontrol(payload:any){
    return this.httpClient.post(`${this.cameraControl}`,payload,{headers:this.headersfromshared})
  }

  getcamerainfo(payload:any){
    return this.httpClient.post(`${this.cameraInfo}`,payload,{headers:this.headersfromshared})

  }
  addPreset(payload:any){
    return this.httpClient.post(`${this.presetControl}`,payload,{headers:this.headersfromshared})

  }
  deletePreset(payload:any){
    return this.httpClient.post(`${this.presetControl}`,payload,{headers:this.headersfromshared})

  }
  listPreset(payload:any){
    return this.httpClient.post(`${this.presetControl}`,payload,{headers:this.headersfromshared})

  }
  listCameraMapping(){
    return this.httpClient.post(`${this.cameraDevice}/list`,{headers:this.headersfromshared})
  
  }
  listDeviceType(){
    return this.httpClient.post(`${this.baseURL}/device/type`,{headers:this.headersfromshared})
  
  }
  addCameraMapping(payload:any){
    return this.httpClient.post(`${this.cameraDevice}/add`,payload,{headers:this.headersfromshared})

  }
  editCameraMapping(payload:any){
    return this.httpClient.post(`${this.cameraDevice}/update`,payload,{headers:this.headersfromshared})

  }
  deleteCameraMapping(payload:any){
    return this.httpClient.post(`${this.cameraDevice}/delete`,payload,{headers:this.headersfromshared})

  }
  getDTSDevices(){
    return this.httpClient.post(`${this.baseURL}/dts/list`,{headers:this.headersfromshared})

  }
  getChannels(payload:any){
    return this.httpClient.post(`${this.baseURL}/channel/list`,payload,{headers:this.headersfromshared})

  }
getSmokeDevices(){
    return this.httpClient.post(`${this.baseURL}/smoke/list`,{headers:this.headersfromshared})

  }
  getHumidityDevices(){
    return this.httpClient.post(`${this.baseURL}/humidity/list`,{headers:this.headersfromshared})

  }
  getCamera(){
    return this.httpClient.post(`${this.baseURL}/camera/list`,{headers:this.headersfromshared})

  }
  listGroups(){
    return this.httpClient.post(`${this.baseURL}/camera/group/list`,{headers:this.headersfromshared})

  }
  createGroup(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/group/create`,payload,{headers:this.headersfromshared})
 
  }
  editGroup(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/group/edit`,payload,{headers:this.headersfromshared})

  }
  deleteGroup(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/group/delete`,payload,{headers:this.headersfromshared})
  }
  createView(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/view/create`,payload,{headers:this.headersfromshared})
  
  }
  listView(){
    return this.httpClient.post(`${this.baseURL}/camera/view/list`,{headers:this.headersfromshared})

  } 
  deleteView(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/view/delete`,payload,{headers:this.headersfromshared})
 
  }
  syncPresets(payload:any){
    return this.httpClient.post(`${this.baseURL}/camera/sync`,payload,{headers:this.headersfromshared})

  }
}
