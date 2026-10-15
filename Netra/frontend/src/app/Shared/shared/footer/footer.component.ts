import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { AlarmAudioService } from 'src/app/Service/alarm-audio.service';
import { SocketService } from 'src/app/Service/socket.service';
import { MatDialog } from '@angular/material/dialog';
import { AlarmDeviceDetailsComponent } from '../alarm-device-details/alarm-device-details.component';
import { PopupService } from '@ng-bootstrap/ng-bootstrap/util/popup';
import { PopupstateService } from 'src/app/Service/popupstate.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.scss']
})
export class FooterComponent implements OnInit, OnDestroy {
  @ViewChild('hooterBtn', { read: ElementRef }) hooterBtn!: ElementRef;
  currentTime: string = '';
  socket: any;
  isBeeping = false;
  userMuted = false;
hasActiveAlarm = false;
  @ViewChild('alarmBeep') alarmBeepRef!: ElementRef<HTMLAudioElement>;
  serverStatusIcon  = 'check_circle'; // default
  serverIconColor  = 'green';
  adapterIcon = 'router'; // material icon for adapter
  adapterIconColor = 'green';
  serverStatus: string = 'Checking...';
  adapterDetails: string = '0/0'; // available / total
  data: any;
  showAdapterPopup = false;
  devices: { name: string,type:string, isOnline: boolean }[] = [];
  serverTime: any;
  intervalId: any; 
  beepTimeout: any;
  lastAlarmState = false;
alarmStartTime: number | null = null;
logoutChannel = new BroadcastChannel('auth-channel');
  constructor(private socketService: SocketService,private alarmAudioService: AlarmAudioService,
    private dialog: MatDialog,
  private popupservice: PopupstateService  ) {}

  ngOnInit() {
    this.logoutChannel.onmessage = (event) => {
  if (event.data === 'logout') {

    // stop alarm immediately
    this.stopBeep();
this.dialog.closeAll();
    // disconnect socket
    if (this.socket) {
      this.socket.off('livePageDashboard');
      this.socket.disconnect();
    }

    // stop interval
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

  }
};
setInterval(() => {

  if (!localStorage.getItem('token')) {

    this.stopBeep();

    if (this.socket) {
      this.socket.disconnect();
    }

    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

  }

}, 1000);
    this.loadStatus();
    this.intervalId = setInterval(() => {
      this.loadStatus();
    }, 15000);
  
    this.connectToSocket();
    this.unlockAudio();
    this.alarmAudioService.registerBeepCallback(() => this.playBeep());
    window.addEventListener('storage', this.syncMuteAcrossTabs.bind(this));

    // Initial mute state
    const storedMute = localStorage.getItem('alarmMuted');
    this.userMuted = storedMute === 'true';
  }

  loadStatus() {
   this.alarmAudioService.getHealthStatus().subscribe((response:any)=>{
   this.data=response.data
  if(response.success){
    this.serverStatus = 'Available';
    this.serverStatusIcon = 'check_circle';
    this.serverIconColor = 'green';
    // this.serverTime = this.data?.time ? this.data.time.split(',')[1].trim() : '';
this.serverTime = this.data?.time
  ? this.data.time
      .split(',')[1]
      .trim()
      .replace(/:\d{2}\s/, ' ')
      .toUpperCase()
  : '';
    this.devices = [];
    this.data.dts.devices.forEach((d: any) =>
      this.devices.push({ name: d.dtsName,  type:'DTS',isOnline: d.isOnline })
    );
    this.data.humiditySensors.devices.forEach((d: any) =>
      this.devices.push({ name: d.name,type:'Humidity Sensor', isOnline: d.isOnline })
    );
    this.data.cameras.devices.forEach((d: any) =>
      this.devices.push({ name: d.name,type:'Camera', isOnline: d.isOnline })
    );
    this.data.smokePanels.devices.forEach((d: any) =>
      this.devices.push({ name: d.name,type:'Smoke Sensor', isOnline: d.isOnline })
    );
this.data.hooters.devices.forEach((d: any) =>
  this.devices.push({ name: d.name, type: 'Hooter', isOnline: d.isOnline })
);
  }
  else {
    this.serverStatus = 'Unavailable';
    this.serverStatusIcon = 'cancel';
  this.serverIconColor = 'red';
  }
  const dtsOnline = Number(response?.data?.dts?.counts?.onlineCount || 0);
  const dtsTotal = Number(response?.data?.dts?.counts?.availableCount || 0);

  const camonline = Number(response?.data?.cameras?.counts?.onlineCount || 0);
  const camTotal = Number(response?.data?.cameras?.counts?.availableCount || 0);

  const smokeonline = Number(response?.data?.smokePanels?.counts?.onlineCount || 0);
  const smokeTotal = Number(response?.data?.smokePanels?.counts?.totalCount || 0);

  const humidityonline = Number(response?.data?.humiditySensors?.counts?.onlineCount || 0);
  const humidityTotal = Number(response?.data?.humiditySensors?.counts?.availableCount || 0);

  const hooterOnline = Number(response?.data?.hooters?.counts?.onlineCount || 0);
const hooterTotal = Number(response?.data?.hooters?.counts?.availableCount || 0);

  const totalOnline = dtsOnline + camonline + smokeonline + humidityonline + hooterOnline;
  const totalCount = dtsTotal + camTotal + smokeTotal + humidityTotal + hooterTotal;
  this.adapterDetails = `${totalOnline}/${totalCount}`;

  if (totalOnline === 0) {
    this.adapterIconColor = 'red';
  } else if (totalOnline < totalCount) {
    this.adapterIconColor = 'yellow'; 
  } else {
    this.adapterIconColor = 'green';
  }

},

) 
  }

  onRefreshClick(){
    this.loadStatus();
  }

  syncMuteAcrossTabs(event: StorageEvent) {
    if (event.key === 'alarmMuted') {
      this.userMuted = event.newValue === 'true';
      if (this.userMuted) {
        this.stopBeep();
      } else {
        this.playBeep();
      }
    }
  }
  
async connectToSocket() {
  this.socket = await this.socketService.socketConnect();

  this.socket.on('livePageDashboard', (response: any) => {
    // Pass both page and data
    this.checkIfAnyActiveAlarm(response.page, response.data);

    console.log('Received livePageDashboard event:', response);
  });
}

//   checkIfAnyActiveAlarm(data: any[]) {
//     this.hasActiveAlarm  = data?.some((alarmGroup: any) => {
//       const activeInAlarmPositions = alarmGroup?.alarmPositions?.some(
//         (alarm: any) => alarm?.isDisabled === false
//       );
//       const activeInFiberBreak = alarmGroup?.fibreBreakAlarmPosition?.some(
//         (alarm: any) => alarm?.isDisabled === false
//       );
//       return activeInAlarmPositions || activeInFiberBreak;
//     });
// console.log('Active Alarm Status:', this.hasActiveAlarm);
//     if (this.hasActiveAlarm) {
//       this.playBeep();
//     } else {
//       this.stopBeep();
//     }
//   }





// checkIfAnyActiveAlarm(data: any[]) {
//   if (!Array.isArray(data)) {
//     this.hasActiveAlarm = false;
//     this.stopBeep();
//     return;
//   }

//   this.hasActiveAlarm = data.some(group => {

//     const forwardActive =
//       Array.isArray(group.forwardAlarms) &&
//       group.forwardAlarms.some((a: { isDisabled: boolean; }) => a.isDisabled === false);

//     const reverseActive =
//       Array.isArray(group.reverseAlarms) &&
//       group.reverseAlarms.some((a: { isDisabled: boolean; }) => a.isDisabled === false);

//     return forwardActive || reverseActive;
//   });

//   console.log("Active Alarm Status:", this.hasActiveAlarm);

//   if (this.hasActiveAlarm) {
//     this.playBeep();
//   } else {
//     this.stopBeep();
//   }
// }

checkIfAnyActiveAlarm(pageData: any, data: any[]) {
  let dtsAlarmActive = false;
  let sensorAlarmActive = false;

  if (Array.isArray(data)) {
    dtsAlarmActive = data.some(group =>
      (Array.isArray(group.forwardAlarms) && group.forwardAlarms.some((a: { isDisabled: any; }) => !a.isDisabled)) ||
      (Array.isArray(group.reverseAlarms) && group.reverseAlarms.some((a: { isDisabled: any; }) => !a.isDisabled))
    );
  }

  //  Sensor alarms
  if (pageData?.sensors) {
    sensorAlarmActive = pageData.sensors.some((sensor: any) => {
      const alarms = sensor.associatedSensor?.alarm;
      if (!alarms) return false;

      return Object.values(alarms).some((alarmType: any) =>
        alarmType && !alarmType.isDisabled
      );
    });
  }

  this.hasActiveAlarm = dtsAlarmActive || sensorAlarmActive;

  console.log("Active Alarm Status:", this.hasActiveAlarm);

  if (this.hasActiveAlarm && !this.lastAlarmState) {
    this.startAlarmBeep();
  }

  if (!this.hasActiveAlarm) {
    this.stopBeep();
    this.alarmStartTime = null;
  }

  this.lastAlarmState = this.hasActiveAlarm;
}
startAlarmBeep() {

  if (this.userMuted) return;

  const audio = this.alarmBeepRef.nativeElement;

  if (this.isBeeping) return;

  audio.play()
    .then(() => {
      this.isBeeping = true;
      this.alarmStartTime = Date.now();

      // Stop after 1 minute
      this.beepTimeout = setTimeout(() => {
        this.stopBeep();
      }, 60000);

    })
    .catch(err => console.warn("Beep blocked", err));
}
  playBeep() {
    if (this.userMuted) return;
  
    const audio = this.alarmBeepRef.nativeElement;
     if (this.isBeeping) return;

  
    const tryPlay = () => {
      audio.play()
        .then(() => {
          this.isBeeping = true;
            // Stop after 1 minute
        if (this.beepTimeout) {
          clearTimeout(this.beepTimeout);
        }

        this.beepTimeout = setTimeout(() => {
          this.stopBeep();
        }, 60000); 
        })
        .catch((err) => {
          console.warn('Beep blocked, retrying...', err);
          setTimeout(tryPlay, 500); // retry after popup is fully rendered
        });
    };
  
    tryPlay();
  }
  unlockAudio() {
    const audio = this.alarmBeepRef.nativeElement;
    try {
      audio.muted = true;
      audio.play().then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        console.log('Audio context unlocked');
      }).catch(err => {
        console.warn('Unlock audio failed:', err);
      });
    } catch (err) {
      console.warn('Unlocking audio exception:', err);
    }
  }
    
  stopBeep() {
    const audio = this.alarmBeepRef.nativeElement;
     if (this.beepTimeout) {
    clearTimeout(this.beepTimeout);
     this.beepTimeout = null;
  }
    if (!audio.paused) {
      audio.pause();
      audio.currentTime = 0;
    }
          this.isBeeping = false;

  }

  toggleAlarmBeep() {
     if (!this.hasActiveAlarm) {
    return; 
  }
    const audio = this.alarmBeepRef.nativeElement;
  
    if (audio.paused) {
      this.userMuted = false;
      localStorage.setItem('alarmMuted', 'false'); 
      audio.play().then(() => this.isBeeping = true)
        .catch(err => console.warn('Manual play blocked:', err));
    } else {
      audio.pause();
      audio.currentTime = 0;
      this.isBeeping = false;
      this.userMuted = true;
      localStorage.setItem('alarmMuted', 'true'); 
          this.stopBeep();

    }
  }



//   toggleAlarmBeep() {

//   if (!this.hasActiveAlarm) return;

//   const audio = this.alarmBeepRef.nativeElement;

//   if (this.userMuted) {

//     this.userMuted = false;
//     localStorage.setItem('alarmMuted', 'false');

//     this.startAlarmBeep();

//   } else {

//     this.userMuted = true;
//     localStorage.setItem('alarmMuted', 'true');

//     this.stopBeep();
//   }
// }
  
  openAlarmPopup(){
    const rect = this.hooterBtn.nativeElement.getBoundingClientRect();
  const dialogRef = this.dialog.open(AlarmDeviceDetailsComponent, {
    width: '20%',
     position: {
      right:  '50px',
      bottom:'40px' 
    },
     disableClose: true
  });
   setTimeout(() => {
    const dialogElement = document.querySelector('.mat-dialog-container');

    if (dialogElement) {
      dialogElement.addEventListener('mouseleave', () => {
        dialogRef.close();
      });
    }
  });
  }

  ngOnDestroy() {
    window.removeEventListener('storage', this.syncMuteAcrossTabs.bind(this));
    this.stopBeep();
  }
}
