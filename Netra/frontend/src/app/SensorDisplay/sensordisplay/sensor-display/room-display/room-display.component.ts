import { Component, EventEmitter, Output, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { RoomtableService } from 'src/app/Service/roomtable.service';
import { RoomviewComponent } from '../roomview/roomview.component';
import { MatDialog } from '@angular/material/dialog';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomdialogComponent } from '../roomdialog/roomdialog.component';
import { RoomViewTabComponent } from '../room-view-tab/room-view-tab.component';

@Component({
  selector: 'app-room-display',
  templateUrl: './room-display.component.html',
  styleUrls: ['./room-display.component.scss'],
})
export class RoomDisplayComponent {
  currentTab: string = 'Sensor Display';
  SensorDisplayChecked: boolean = true;
  pagename: string = 'Sensor Display';
  sidebarOpen: boolean = true;

  private socket: any;
  paginatedRoomDetails: Roomdetails[] = [];
  currentPage: number = 1;
  itemsPerPage: number = 12;
  roomDetails: Roomdetails[] = [];
  selectedcameraid: any;
  isPopupOpen = false;

  constructor(
    private roomtableservice: RoomtableService,
    public dialog: MatDialog,
    private socketservice: SocketService
  ) {}

  ngOnInit() {
    this.roomtablelist();
    this.paginateUsers();
       this.getLiveStream()

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }

  roomdialog(roomId: any,type:any) {
    console.log(roomId)
    this.disconnectSocket();
    const dialogRef = this.dialog.open(RoomViewTabComponent, {
height:'60%',
      width: '65%',
      data: { roomId: roomId,
        type:type
       },
    });
    dialogRef.afterClosed().subscribe((result) => {
      console.log(result, 'Closed');
      if (this.socket) {
        console.log("Socket CLosed");
        this.socket.emit('clearRoomInfo');
      }
      this.roomtablelist();
    });
    
  }

  tabledata: any;
  roomtablelist() {
    this.roomtableservice.getroomtabledata().subscribe((response: any) => {
      this.roomDetails = response.data;
      console.log(this.tabledata);
      this.paginateUsers();
    });
    this.getSocketData();
  }

  async getSocketData() {
    this.socket = await this.socketservice.socketConnect();
    console.log('Socket Connection establisheddd');
    this.socket.on('liveRoomData', (data: any) => {
      console.log(data);
      this.roomDetails = data;
      this.paginateUsers();
    });
  }

  ngOnDestroy(){
    this.socket.emit('clear');
  }

  disconnectSocket() {
    if (this.socket) {
      this.socket.emit('clear');
      console.log('Socket connection closed');
    }
  }

  addcameraDailog(camera: camera) {
    this.selectedcameraid = camera.id;
    console.log(this.selectedcameraid);

    const dialogRef = this.dialog.open(RoomviewComponent, {
      data: { cameraId: this.selectedcameraid },
    });
    dialogRef.afterClosed().subscribe((result) => {
      console.log(result);
    });
  }


  paginateUsers() {
    const startIndex = (this.currentPage - 1) * this.itemsPerPage;
    const endIndex = startIndex + this.itemsPerPage;
    this.paginatedRoomDetails = this.roomDetails.slice(startIndex, endIndex);
    console.log(this.paginatedRoomDetails);
  }

  goToPage(page: number) {
    this.currentPage = page;
    this.paginateUsers();
  }

  totalPages() {
    return Math.ceil(this.roomDetails.length / this.itemsPerPage);
  }


  getBatteryStatusClass(status: string): string {
    switch (status) {
      case 'Battery Normal':
        return 'battery-normal';
      case 'Battery Fail':
        return 'battery-fail';
      case 'Battery Low':
        return 'battery-low';
      default:
        return '';
    }
  }

  getChargerStatusClass(status: string): string {
    switch (status) {
      case 'Charger Normal':
        return 'battery-normal';
      case 'Charger Fail':
        return 'battery-fail';
      default:
        return '';
    }
  }

  getMainsStatusClass(status: string): string {
    return status === 'Mains Fail' ? 'status-yellow' : 'status-green';
  }

  getNACStatusClass(status: string): string {
    if (status === 'NAC 1 Normal' || status === 'NAC 2 Normal') {
      return 'status-green';
    } else if (status === 'NAC 1 Open' || status === 'NAC 2 Open') {
      return 'status-yellow';
    } else {
      return 'status-red';
    }
  }
  gethumidityStatusClass(humiditysensor: any): string {
    if (!humiditysensor) {
      return '';
    }

    if (
      humiditysensor.humidityAlarm == 'Alarm' ||
      humiditysensor.temperatureAlarm == 'Alarm'
    ) {
      return 'active-cell';
    } else if (humiditysensor.humidityAlarm === 'Fault') {
      return 'status-fault';
    } else if (humiditysensor.humidityAlarm === 'Normal') {
      return 'normal-cell';
    } else {
      return 'status-grey';
    }
  }

  getfirerakshakStatusClass(fireRakshak: firerakshakzone[]): string {
    if (!fireRakshak || fireRakshak.length === 0) {
      return '';
    }
    if (fireRakshak.some((fire) => fire.status !== 'Normal')) {
      return 'active-cell'; 
    }
    return 'normal-cell'; 
  }
  openCameraLive(sensor:any){
    if (this.isPopupOpen) {
      return; 
    }
    this.isPopupOpen = true; 

    console.log("open")
 this.selectedcameraid=typeof sensor === 'number' ? sensor : sensor?.sensorData?.id;

const dialogRef = this.dialog.open(RoomviewComponent, {

data:{
cameraId:this.selectedcameraid
},

disableClose: true
});
dialogRef.afterClosed().subscribe(() => {
this.isPopupOpen = false;
});
  }

async getLiveStream() {
  console.log("socket-livestream");
  
  this.socket = await this.socketservice.socketConnect();

  this.socket.on('latestalarmCameraPopup', (data: any) => {
    console.log("latestalarmCameraPopup:", data);
this.openCameraLive(data);
   
  });

 
}

 
}


export interface Roomdetails {
  room: room;
  cameras: camera[];
  fireRakshak: firerakshak;
  humiditySensors: humiditysensor[];
  smokePanels: SmokePanel[];
}
export interface SmokePanel {
  id: any;
  name: any;
  startingAddress: any;
  slaveId: any;
  totalloopcard: any;
  MainsStatus: any;
  BatteryStatus: any;
  ChargerStatus: any;
  NAC1Status: any;
  NAC2Status: any;
  isOnline: any;
  smokeSensors:smokesensorData[]
}

export interface smokesensorData{
  id: any,
  name: any,
  status: any,
  loop: any
}

export interface camera {
  id: any;
  name: string;
  status: any;
  AverageTemp: any;
  MinTemp: any;
  MaxTemp: any;
  Type: any;
}

export interface firerakshak {
  zones: firerakshakzone[];
  fibreBreaks: fibrebreakfirerakshak[];
}
export interface fibrebreakfirerakshak {
  status: any;
  channelName: any;
  alarmPosition: any;
}
export interface firerakshakzone {
  id: any;
  channelName: any;
  zoneName: string;
  maximumTemperature: any;
  maximumTemperatureThreshold: any;
  rateValue: any;
  rateThreshold: any;
  deviationValue: any;
  deviationThreshold: any;
  status: any;
}

export interface humiditysensor {
  id: any;
  name: any;
  latestTemperature: any;
  latestHumidity: any;
  temperatureAlarm: any;
  humidityAlarm: any;
  humidityThreshold: any;
  temperatureThreshold: any;
  status: any;
}

export interface room {
  id: any;
 roomName: any;
 buildingName:any;
 floorName:any;
  humiditySensorsCount: any;
  smokeSensorsCount: any;
  camerasCount: any;
}

