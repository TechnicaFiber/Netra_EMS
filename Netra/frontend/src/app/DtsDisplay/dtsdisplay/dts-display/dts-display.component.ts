import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { RoomdialogComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomdialog/roomdialog.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { RoomtableService } from 'src/app/Service/roomtable.service';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-dts-display',
  templateUrl: './dts-display.component.html',
  styleUrls: ['./dts-display.component.scss'],
})
export class DtsDisplayComponent {
  dtsdisplaychecked: boolean = true;
  currentTab: string = 'FIRE RAKSHAK';
  private socket: any;
  sidebarOpen: boolean = true;
  selectedcameraid: any;
  isPopupOpen = false;

  dts: Roomdetails[] = [];

  constructor(private roomtableservice: RoomtableService, 
 public readonly dialog:MatDialog ,private socketservice:SocketService) {}

  ngOnInit() {
    this.getDTSData();
        this.getLiveStream();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  getDTSData() {
    this.roomtableservice.getdtsdata().subscribe((response: any) => {
      this.dts = response.data;
      console.log(this.dts);
    });
    this.getSocketData();
  }

  isStatusArray(status: string | status[]): status is status[] {
    return Array.isArray(status);
  }
isAlarmArray(status: any): status is { alarmType: string; alarmPosition: number }[] {
  return Array.isArray(status);
}

  getStatusColor(status: string): string {
    switch (status) {
      case 'normal':
        return 'status-normal';
      case 'connection failure':
        return 'status-connection-failure';
      default:
        return 'status-critical';
    }
  }

  roomdialog(roomId:any,dts:any){
    console.log(roomId)
    this.disconnectSocket();
    const dialogRef = this.dialog.open(RoomdialogComponent,{
      minWidth:'1350px',
      data:{roomId: roomId,
        type:dts
      },
      
    })
    dialogRef.afterClosed().subscribe((result)=>{
      console.log(result,"closed");
      if (this.socket) {
        console.log("Socket CLosed");
        this.socket.emit('clearRoomDts');
      }
      this.getDTSData();  
    })
  }

  async getSocketData() {
    this.socket = await this.socketservice.socketConnect();
    console.log('Socket Connection establisheddd');
    this.socket.on('liveRoomDtsData', (data: any) => {
      console.log(data);
      this.dts = data;
    });
  }
  
  disconnectSocket() {
    if (this.socket) {
      this.socket.emit('clearRoomDts');
      console.log('Socket connection closed');
    }
  }

  ngOnDestroy(){
    this.socket.emit('clearRoomDts');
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


  // rooms: Rooom[] = [
  //   {
  //     id:256,
  //     name: 'Room 1: FRW EBR',
  //     fibreBreaks:[
  //       {
  //         status: 'Fibre Break',
  //         channelName: 'Ch1',
  //         alarmPosition: 5,
  //         dtsName:'DTS A'
  //       }
  //     ],
  //     zones: [
  //       {
  //         zoneName: 'ZONE 1',
  //         channelName: 'Channelll 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 2',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'Connection Failure',
  //       },
  //       {
  //         zoneName: 'ZONE 3',
  //         channelName: 'Channelll 1',
  //         maximumTemperature: 50,
  //         status: [
  //           {
  //               alarmType: "Rate of Rise",
  //               alarmPosition: 15
  //           },
  //           {
  //               alarmType:"Pre Alarm",
  //               alarmPosition: 7
  //           }
  //       ]
  //       },
  //       {
  //         zoneName: 'ZONE 4',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 5',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 6',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 7',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 8',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 9',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'Connection Failure',
  //       },
  //       {
  //         zoneName: 'ZONE 10',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 10',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //       {
  //         zoneName: 'ZONE 10',
  //         channelName: 'Channel 1',
  //         maximumTemperature: 50,
  //         status: 'normal',
  //       },
  //     ],
  //   },
  //   {
  //     name: 'Room 2: AFT EBR',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 11', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 12', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS B' },
  //       { zoneName: 'ZONE 13', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 14', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 15', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical',dtsName:'DTS A' }, // Red color
  //       { zoneName: 'ZONE 16', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 17', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 18', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 19', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //     ],
  //   },
  //   {
  //     name: 'Room 3: MCO',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A' },
  //     ],
  //   },
  //   {
  //     name: 'Room 4: Galley',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal' ,dtsName:'DTS A'},
  //     ],
  //   },
  //   {
  //     name: 'Room 5: Cam',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //     ],
  //   },
  //   {
  //     name: 'Room 6: OPS',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 3', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical',dtsName:'DTS A' }, // Red color
  //       { zoneName: 'ZONE 4', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 5', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 6', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //       { zoneName: 'ZONE 7', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A' },
  //     ],
  //   },
  //   {
  //     name: 'Room 7: OPS',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 3', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical',dtsName:'DTS A'  }, // Red color
  //       { zoneName: 'ZONE 4', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 5', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 6', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 7', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //     ],
  //   },
  //   {
  //     name: 'Room 10: OPS',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 3', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical',dtsName:'DTS A'  }, // Red color
  //       { zoneName: 'ZONE 4', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 5', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 6', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 7', channelName: 'Channel 1', maximumTemperature: 50, status: 'Connection Failure',dtsName:'DTS A'  },
  //     ],
  //   },
  //   {
  //     name: 'Room 11: OPS',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //       { zoneName: 'ZONE 3', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical' }, // Red color
  //       { zoneName: 'ZONE 4', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //       { zoneName: 'ZONE 5', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //       { zoneName: 'ZONE 6', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //       { zoneName: 'ZONE 7', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal' },
  //     ],
  //   },
  //   {
  //     name: 'Room 12: OPS',
  //     fibreBreaks:[
  //     ],
  //     zones: [
  //       { zoneName: 'ZONE 1', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 2', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 3', channelName: 'Channel 1', maximumTemperature: 50, status: 'critical',dtsName:'DTS A'  }, // Red color
  //       { zoneName: 'ZONE 4', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 5', channelName: 'Channel 1', maximumTemperature: 50, status: 'Normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 6', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A'  },
  //       { zoneName: 'ZONE 7', channelName: 'Channel 1', maximumTemperature: 50, status: 'normal',dtsName:'DTS A'  },
  //     ],
  //   },
  // ];

//   clientrooms:any=[
//     {
//       "id": 17,
//       "name": "AFT EBR",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 80,
//               "zoneName": "Deck 9 other",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 79,
//               "zoneName": "DECK 9 Boiler 7 & 8 front",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 78,
//               "zoneName": "DECK 9 Boiler 5 & 6",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 77,
//               "zoneName": "DECK 9 Boiler 7&8 back ",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 75,
//               "zoneName": "Deck 8 Other",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 76,
//               "zoneName": "Deck 9 With loop",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 73,
//               "zoneName": "Deck 8 Boiler 5 & 6",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 74,
//               "zoneName": "DECK 8 Boiler 5",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 75,
//               "zoneName": "Deck 8 Other",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 73,
//               "zoneName": "Deck 8 Boiler 5 & 6",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 72,
//               "zoneName": "DECK 8 Boiler 6",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 71,
//               "zoneName": "DECK 8 Cross section",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 64,
//               "zoneName": "TBU Other",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 69,
//               "zoneName": "Deck 8 Boiler 8",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 66,
//               "zoneName": "TBU-DECK 8",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 67,
//               "zoneName": "Deck 8 start",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 68,
//               "zoneName": "Deck 8 back Boiler 8 & 7",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 65,
//               "zoneName": "TBU",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 66,
//               "zoneName": "TBU-DECK 8",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 70,
//               "zoneName": "DECK 8 Boiler 7",
//               "channelName": "AFT EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 18,
//       "name": "OPS,ADR,EW",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 85,
//               "zoneName": "4J6 TO OPS ROOM",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 86,
//               "zoneName": "OPS-ADR-EW",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 19,
//       "name": "4J8 & 4J4",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 83,
//               "zoneName": "HF TO 4J6",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 84,
//               "zoneName": "4J8 & 4J4",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 20,
//       "name": "HF ROOM",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 81,
//               "zoneName": "DCHQ TO HF",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 82,
//               "zoneName": "HF ROOM",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 21,
//       "name": "7K11 DG CMR",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 90,
//               "zoneName": "7K11  DG  CMR",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 22,
//       "name": "MCO ROOM",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 87,
//               "zoneName": "EW TO MCO",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 88,
//               "zoneName": "MCO ROOM",
//               "channelName": "ops",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 23,
//       "name": "FWD EBR",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 60,
//               "zoneName": "DECK 9 Boiler 1",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 61,
//               "zoneName": "END Loop",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 57,
//               "zoneName": "Deck 9 Boiler 4",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 54,
//               "zoneName": "Deck 8 other",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 53,
//               "zoneName": "DECK 8 Boiler 4",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 52,
//               "zoneName": "Boiler 3,4 Front",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 48,
//               "zoneName": "TBU 1 LEFT SIDE",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 46,
//               "zoneName": "TBU 4 RIGHT SIDE",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 55,
//               "zoneName": "deck 8 to deck 9",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 50,
//               "zoneName": "DECK 8 Boiler 2",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 59,
//               "zoneName": "Deck 9 Boiler 2",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 58,
//               "zoneName": "Deck 9 Boiler 3",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 56,
//               "zoneName": "DECK 9 other",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 51,
//               "zoneName": "DECK 8 Boiler 3",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 43,
//               "zoneName": "TBU2 BACK",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 49,
//               "zoneName": "DECK 8 Boiler 1",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 47,
//               "zoneName": "TBU DECK ",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 45,
//               "zoneName": "TBU 4 BACK",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 44,
//               "zoneName": "TBU 3 BACK",
//               "channelName": "FWD EBR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 24,
//       "name": "JUNIOR SAILOR  GALLEY",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 91,
//               "zoneName": "DCHQ TO JUNIOR GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 92,
//               "zoneName": "JUNIOR SAILOR  GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 91,
//               "zoneName": "DCHQ TO JUNIOR GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 25,
//       "name": "SENIOR SAILOR GALLEY",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 95,
//               "zoneName": "OFFICER TO SENIOR GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 96,
//               "zoneName": "SENIOR SAILOR GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 26,
//       "name": "OFFICER GALLEY",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 94,
//               "zoneName": "OFFICER GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           },
//           {
//               "id": 95,
//               "zoneName": "OFFICER TO SENIOR GALLEY",
//               "channelName": "GALLEY",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   },
//   {
//       "id": 27,
//       "name": "TRACTOR GARAGE room",
//       "fibreBreaks": [],
//       "zones": [
//           {
//               "id": 98,
//               "zoneName": "TRACTOR GARAGE",
//               "channelName": "TRACTOR",
//               "dtsName": "FIRE RAKSHAK",
//               "status": "Connection Failure"
//           }
//       ]
//   }
// ]

}
interface Zoone {
  zoneName: string;
  channelName: string;
  maximumTemperature: number;
  dtsName?:any;
  status:string | status[]; // e.g., 'normal', 'warning', 'critical' for different colors
}

interface Rooom {
  id?:any
  name: string;
  zones: Zoone[];
  fibreBreaks: fibrebreak[];
}

// newone

interface Roomdetails {
  id: any;
  roomName: any;
  buildingName:any;
  floorName:any;
  fibreBreaks: fibrebreak[];
  zones: Zone[];
}

export interface Zone {
  id: any;
  dtsName:any
  zoneName: any;
  channelName: any;
  maximumTemperature: any;
  maximumTemperatureThreshold: any;
  minimumValue:any;
  rateValue: any;
  rateThreshold: any;
  deviationValue: any;
  deviationThreshold: any;
  AverageTemperatureValue:any;
  alarmType:any;
  status: string | status[];
}

export interface fibrebreak {
  status: any;
  channelName: any;
  alarmPosition: any;
  dtsName:any
}

export interface status {
  alarmType: any;
  alarmPosition: any;
}
