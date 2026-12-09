import { EventEmitter, Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DtsManagementService {
  headers:any;
  baseURL:string = `${environment.apiUrl}`;
  private readonly labelsSource = new BehaviorSubject<any[]>([]);

  constructor( private readonly httpClient: HttpClient,
    private readonly  sharedservice: SharedService)  {}
    filterClearClicked = new EventEmitter();

  ngOnInit(): void {
    this.headers = this.sharedservice.getHeaders(); 
   }
   labels$ = this.labelsSource.asObservable();
 
   updateLabels(labels: any[]) {
     this.labelsSource.next(labels);
   }
   onScan(){
    return this.httpClient.post(`${this.baseURL}/dts/coms`,
    { headers: this.headers })   
   }
   GetData(payload?:any){
    return this.httpClient.post(`${this.baseURL}/dts/list`,payload,
    { headers: this.headers })   
   }
   addDts(userObj:any){
    return this.httpClient.post(`${this.baseURL}/dts/add`,userObj,
    {headers:this.headers})
  }
  editDts(userObj:any){
    return this.httpClient.post(`${this.baseURL}/dts/edit`,userObj,
    {headers:this.headers})       
  }
  deleteDts(userObj:any){
    return this.httpClient.post(`${this.baseURL}/dts/delete`,userObj,
    {headers:this.headers})
  }
  addChannel(userObj:any){
    return this.httpClient.post(`${this.baseURL}/channel/add`,userObj,
    {headers:this.headers})
  }
  getChannelData(payload:any){
    return this.httpClient.post(`${this.baseURL}/channel/list`,payload,
    { headers: this.headers })   
  }
  deleteChannel(userObj:any){
    return this.httpClient.post(`${this.baseURL}/channel/delete`,userObj,
    {headers:this.headers})
  }
  editChannel(userObj:any){
    return this.httpClient.post(`${this.baseURL}/channel/edit`,userObj,
    {headers:this.headers})
  }
  getZoneList(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/list`,payload,
    { headers: this.headers }) 
  }
  addZone(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/add`,payload,
    { headers: this.headers }) 
  }
  editZone(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/edit`,payload,
    { headers: this.headers }) 
  }
  deleteZone(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/delete`,payload,
    { headers: this.headers })
  }
  loadChannelConfiguration(payload:any){
    return this.httpClient.post(`${this.baseURL}/config/load/channels`,payload,
    { headers: this.headers })
  }
  loadZoneConfiguration(payload:any){
    return this.httpClient.post(`${this.baseURL}/config/load/zones`,payload,
    { headers: this.headers })
  }
  getSubzone(payload:any){
    return this.httpClient.post(`${this.baseURL}/subzone/list`,payload,
    { headers: this.headers }) 
  }
  addSubzone(payload:any){
  return this.httpClient.post(`${this.baseURL}/subzone/add`,payload,
    { headers: this.headers }) 
  }
  editSubzone(payload:any){
    return this.httpClient.post(`${this.baseURL}/subzone/edit`,payload,
      { headers: this.headers }) 
    }
    deleteSubzone(payload:any){
      return this.httpClient.post(`${this.baseURL}/subzone/delete`,payload,
        { headers: this.headers }) 
      }
  dtsFilter(payload:any){
    return this.httpClient.post(`${this.baseURL}/dts/filter`,payload,
    { headers: this.headers }) 
  }
  channelFilter(payload:any){
    return this.httpClient.post(`${this.baseURL}/channel/filter`,payload,
    { headers: this.headers }) 
  }
  zoneFilter(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/filter`,payload,
    { headers: this.headers }) 
  }
  subzoneFilter(payload:any){
    return this.httpClient.post(`${this.baseURL}/subzone/filter`,payload,
    { headers: this.headers }) 
  }
  addChannelCoordinates(payload:any){
    return this.httpClient.post(`${this.baseURL}/channel/cordinates/add`,payload,
    { headers: this.headers })   
   }
   addZoneCoordinates(payload:any){
    return this.httpClient.post(`${this.baseURL}/zone/cordinates/add`,payload,
    { headers: this.headers })   
   }

   addPage(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/add`,payload,
    { headers: this.headers })  
   }
   editPage(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/edit`,payload,
    { headers: this.headers })  
   }
   getPageList(){
    return this.httpClient.post(`${this.baseURL}/page/list`,
    { headers: this.headers })  
   }
   deletePage(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/delete`,payload,
    { headers: this.headers })  
   }
   addPath(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/line`,payload,
    { headers: this.headers })  
   }
   getCoordinates(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/info`,payload,
    { headers: this.headers })  
   }
   getConnected(payload:any){
    return this.httpClient.post(`${this.baseURL}/line/edit`,payload,
    { headers: this.headers })  
   }
   deleteLine(payload:any){
    return this.httpClient.post(`${this.baseURL}/line/delete`,payload,
      { headers: this.headers })  


   }
   deleteSensor(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/sensor/delete`,payload,
      { headers: this.headers })  


   }
   addSensorIcons(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/sensor`,payload,
      { headers: this.headers })  
   }
   getSmoke(){
    return this.httpClient.post(`${this.baseURL}/smoke/listsensor`,
      { headers: this.headers })  
   }
   getHumidity(){
    return this.httpClient.post(`${this.baseURL}/humidity/list`,
      { headers: this.headers })  
   }
   getCamera(){
    return this.httpClient.post(`${this.baseURL}/camera/list`,
      { headers: this.headers })  
   }
   getSensorConnect(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/sensor/connect`,payload,
      { headers: this.headers })  
   }
   addLabeldata(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/label/add`,payload,
      { headers: this.headers })  
   }
   updateLabeldata(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/label/edit`,payload,
      { headers: this.headers })  
   }
   deleteLabel(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/label/delete`,payload,
      { headers: this.headers })  
   }
   importTree(payload:any){
    return this.httpClient.post(`${this.baseURL}/page/importPage`,payload,
      { headers: this.headers })  
   }
}
