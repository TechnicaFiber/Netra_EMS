import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { SharedService } from './shared.service';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class SensorService {
  headersfromshared:any
  addhumdityAPI:string=`${environment.apiUrl}/humidity/add`
  humiditylist:string=`${environment.apiUrl}/humidity/list`
  edithumiditylist:string=`${environment.apiUrl}/humidity/edit`
  deletehumiditylist:string = `${environment.apiUrl}/humidity/delete`
  addsmokesensorlistAPI:string=`${environment.apiUrl}/smoke/add`
  smokesensorlistAPI:string=`${environment.apiUrl}/smoke/list`
  editsmokesensorlistAPI:string=`${environment.apiUrl}/smoke/edit`
  deletesmokesensorlistAPI:string=`${environment.apiUrl}/smoke/delete`
  addcamerasensorAPI:string=`${environment.apiUrl}/camera/create`
  cameraSensorApi:string=`${environment.apiUrl}/camera/create/nvr`
  allcameralistAPI:string = `${environment.apiUrl}/camera/list`
  vmsCameraList:string = `${environment.apiUrl}/camera/list/monitor`
  editCameralistAPI:string=`${environment.apiUrl}/camera/update/nvr`
  editCamera:string=`${environment.apiUrl}/camera/update`
  deletecameralistAPI:string=`${environment.apiUrl}/camera/remove/nvr`
  deletecamera:string=`${environment.apiUrl}/camera/remove`
getSmokeAlarms:string=`${environment.apiUrl}/smoke/alarm/list`
getHumidityAlarms:string=`${environment.apiUrl}/humidity/alarm/list`

  getsmokesensorlistAPI:string=`${environment.apiUrl}/smoke/listsensor`
  editPanelAPI:string=`${environment.apiUrl}/smoke/editpanel`
  editSensorAPI:string=`${environment.apiUrl}/smoke/editsensor`

  listSensortype:string=`${environment.apiUrl}/sensor/listSensorType`
  listPanelSensortype:string=`${environment.apiUrl}/pannel/listSensorType`
  listingPannelsensor:string=`${environment.apiUrl}/sensor/listPannelSensor`
  baseURL:string = `${environment.apiUrl}`;

  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }
  
  ngOnInit(){
    this.headersfromshared= this.sharedservice.getHeaders();
  }

  getaddhumidity(payload:any){
    return this.httpClient.post(`${this.addhumdityAPI}`,payload,{headers:this.headersfromshared})
  }

  gethumiditylist(){
    return this.httpClient.post(`${this.humiditylist}`,{headers:this.headersfromshared})
  }

  getedithumditylist(payload:any){
    return this.httpClient.post(`${this.edithumiditylist}`,payload,{headers:this.headersfromshared})

  }

  getdeletehumiditylist(payload:any){
    return this.httpClient.post(`${this.deletehumiditylist}`,payload,{headers:this.headersfromshared})
  }

  getaddsmokesensorlist(payload:any){
    return this.httpClient.post(`${this.addsmokesensorlistAPI}`,payload,{headers:this.headersfromshared})

  }

  geteditsmokepanellist(payload:any){
    return this.httpClient.post(`${this.editPanelAPI}`,payload,{headers:this.headersfromshared})
  }

  getupdateeditsensor(payload:any){
    return this.httpClient.post(`${this.editSensorAPI}`,payload,{headers:this.headersfromshared})

  }

  getsmokesensorlist(payload?:any){
    return this.httpClient.post(`${this.smokesensorlistAPI}`,payload,{headers:this.headersfromshared})

  }

  geteditsmokesensorlist(payload:any){
    return this.httpClient.post(`${this.editsmokesensorlistAPI}`,payload,{headers:this.headersfromshared})

  }

  getdeletesmokesensorlist(payload:any){
    return this.httpClient.post(`${this.deletesmokesensorlistAPI}`,payload,{headers:this.headersfromshared})

  }

  getaddcamerasesnorlist(payload:any){
    return this.httpClient.post(`${this.addcamerasensorAPI}`,payload,{headers:this.headersfromshared})
  }
 addcamerasesnorlist(payload:any){
    return this.httpClient.post(`${this.cameraSensorApi}`,payload,{headers:this.headersfromshared})
  }
getVmsCameraList(){
  return this.httpClient.post(`${this.vmsCameraList}`,{headers:this.headersfromshared})

}
  getallcameralist(){
    return this.httpClient.post(`${this.allcameralistAPI}`,{headers:this.headersfromshared})
  }

  geteditcameralist(payload:any){
    return this.httpClient.post(`${this.editCameralistAPI}`,payload,{headers:this.headersfromshared})
  }
  
editCameraSensor(payload:any){
  return this.httpClient.post(`${this.editCamera}`,payload,{headers:this.headersfromshared})

}
  getdeletecamera(payload:any){
    return this.httpClient.post(`${this.deletecameralistAPI}`,payload,{headers:this.headersfromshared})

  }
  deleteChannelCamera(payload:any){
    return this.httpClient.post(`${this.deletecamera}`,payload,{headers:this.headersfromshared})

  }
  addSmokePanel(payload:any){
    return this.httpClient.post(`${this.baseURL}/smoke/addPanel`,payload,{headers:this.headersfromshared})

  }
  getLoopcard(payload:any){
    return this.httpClient.post(`${this.baseURL}/smoke/listloopcard`,payload,{headers:this.headersfromshared})

  }
  addSensor(payload:any){
    return this.httpClient.post(`${this.baseURL}/smoke/addsensor`,payload,{headers:this.headersfromshared})

  }

  smokesensorlist(){
    return this.httpClient.post(`${this.getsmokesensorlistAPI}`,{headers:this.headersfromshared})
  }

  getlistsensortype(){
    return this.httpClient.post(`${this.listSensortype}`,{headers:this.headersfromshared})
  }

  getPannlsensortype(){
    return this.httpClient.post(`${this.listPanelSensortype}`,{headers:this.headersfromshared})
  }

  getlistPannelwithsensor(){
    return this.httpClient.post(`${this.listingPannelsensor}`,{headers:this.headersfromshared})
  }
  getSmokeSensorAlarms(payload:any){
    return this.httpClient.post(`${this.getSmokeAlarms}`,payload,{headers:this.headersfromshared})

  }
  getHumiditySensorAlarms(payload:any){
    return this.httpClient.post(`${this.getHumidityAlarms}`,payload,{headers:this.headersfromshared})

  }
  gethooterlist(){
    return this.httpClient.post(`${this.baseURL}/hooter/list`,{headers:this.headersfromshared})
  }
  updateHooter(payload:any){
    return this.httpClient.post(`${this.baseURL}/hooter/edit`,payload,{headers:this.headersfromshared})
  }
  addHooter(payload:any){
    return this.httpClient.post(`${this.baseURL}/hooter/add`,payload,{headers:this.headersfromshared})
  }
  deleteHooter(payload:any){
    return this.httpClient.post(`${this.baseURL}/hooter/delete`,payload,{headers:this.headersfromshared})
  }
    muteHooter(payload:any){
    return this.httpClient.post(`${this.baseURL}/hooter/mute`,payload,{headers:this.headersfromshared})
  }
}
