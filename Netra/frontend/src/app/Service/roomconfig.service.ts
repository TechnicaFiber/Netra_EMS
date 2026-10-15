import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { BehaviorSubject,Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RoomconfigService {
  headersfromshared:any
  roomlistAPI:string=`${environment.apiUrl}/room/list`
  roominfoAPI:string=`${environment.apiUrl}/page/room`
  roominfoDTS:string=`${environment.apiUrl}/room/dts`
 roomaddAPI:string=`${environment.apiUrl}/room/add`
 editroominfoAPI:string=`${environment.apiUrl}/room/info`
 editsaveAPI:string=`${environment.apiUrl}/room/edit`
 deleteroominfoAPI:string=`${environment.apiUrl}/room/delete`

  private selectedBuildingIdSource = new BehaviorSubject<any>(null);
  selectedBuildingId$ = this.selectedBuildingIdSource.asObservable();
  private selectedFloorIdSource = new BehaviorSubject<any>(null);
  selectedFloorId$ = this.selectedFloorIdSource.asObservable();
  private selectedRoomIdSource = new BehaviorSubject<any>(null);
  selectedRoomId$ = this.selectedRoomIdSource.asObservable();
  private selectedEquipmentSubject: BehaviorSubject<{ type: string, id: string }[]> = new BehaviorSubject<{ type: string, id: string }[]>([]);
  selectedEquipment$: Observable<{ type: string, id: string }[]> = this.selectedEquipmentSubject.asObservable();


  constructor(private httpClient:HttpClient,private readonly sharedservice:SharedService) { }

  ngOnInit(){
    this.headersfromshared= this.sharedservice.getHeaders();
  }

  getroomlist(){
    return this.httpClient.post(`${this.roomlistAPI}`,{headers:this.headersfromshared})

  }

  getroominfo(payload:any){
    return this.httpClient.post(`${this.roominfoAPI}`,payload,{headers:this.headersfromshared})
  }

  
  getroomadd(payload:any){
    return this.httpClient.post(`${this.roomaddAPI}`,payload,{headers:this.headersfromshared})
  }

  getroomDTS(payload:any){
    return this.httpClient.post(`${this.roominfoDTS}`,payload,{headers:this.headersfromshared})
  }

  getroominfoeditAPI(payload:any){
    return this.httpClient.post(`${this.editroominfoAPI}`,payload,{headers:this.headersfromshared})
  }

  getroomsaveedit(payload:any){
    return this.httpClient.post(`${this.editsaveAPI}`,payload,{headers:this.headersfromshared})

  }

  getdeleteroominfo(payload:any){
    return this.httpClient.post(`${this.deleteroominfoAPI}`,payload,{headers:this.headersfromshared})
  }

  setSelectedBuildingId(buildingId: any) {
    this.selectedBuildingIdSource.next(buildingId);
  }

  setSelectedFloorId(floorId: any) {
    this.selectedFloorIdSource.next(floorId);
  }

  setSelectedRoomId(roomId: any) {
    this.selectedRoomIdSource.next(roomId);
  }
  setSelectedEquipment(selectedEquipment: { type: string, id: string }[]) {
    this.selectedEquipmentSubject.next(selectedEquipment);
  }

  getSelectedEquipment(): Observable<{ type: string, id: string }[]> {
    return this.selectedEquipment$;
  }

}
