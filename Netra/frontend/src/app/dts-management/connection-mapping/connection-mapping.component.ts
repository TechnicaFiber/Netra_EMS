import { Component, ElementRef, EventEmitter, Inject, Output, ViewChild } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatStepper } from '@angular/material/stepper';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

export interface DTS {
  id: number;
  dtsName: string;
}

export interface Channel {
  channelName: any;
  id: number;
}

export interface Zone {
  id: number;
  zoneName: string;
}

export interface SensorType {
  id: number;
  name: string;
}

export interface Sensor {
  id: number;
  name: string;
}

@Component({
  selector: 'app-connection-mapping',
  templateUrl: './connection-mapping.component.html',
  styleUrls: ['./connection-mapping.component.scss']
})
export class ConnectionMappingComponent {
  @ViewChild('canvasElement', { static: true })
  canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasElement', { static: true }) canvasElement!: ElementRef<HTMLCanvasElement>;

  @ViewChild('imageElement', { static: true })
  image!: ElementRef<HTMLImageElement>;
  @ViewChild('dtsDropdown') dtsDropdown!: ElementRef<HTMLSelectElement>;
  @ViewChild('channelDropdown') channelDropdown!: ElementRef<HTMLSelectElement>;
  @ViewChild('zoneDropdown') zoneDropdown!: ElementRef<HTMLSelectElement>;
  @ViewChild('stepper') stepper!: MatStepper;
  private readonly ctx!: CanvasRenderingContext2D;
  @Output() savebtnClicked = new EventEmitter<any>();
  selectedImageUrl: any;
  lineThickness: number = 3;
  lines: { start: { x: number, y: number }, end: { x: number, y: number } }[] = [];
  DTSlist: DTS[] = [];
  Channelist: Channel[] = [];
  ZoneList: Zone[] = [];
  selectedRow: any = null;
  linesList: any[] = [];
  sensorsList:any[]=[];
  smokeName:any[]=[];
  cameraName:any[]=[];
  humidityName:any[]=[];
  selectedDtsId: number | null | undefined;
  selectedChannelId: number | undefined | null;
  selectedZoneId: number | undefined | null;
  selectedDtsName: string | null = null;
  selectedChannelName: string | null = null;
  deviceId: any;
  selectedSensorTypes: number[] = []; 
  selectedSensors: number[] = []; 
  channelId: any;
  connectedChannelIds: number[] = [];
  hasAppliedChanges: boolean = false;
  validationError: string | null = null;

  constructor(
    private readonly dtsService: DtsManagementService,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private readonly dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.selectedImageUrl = this.data.imageUrl;
    this.getInfo();
  }

  dtsInfo = new FormGroup({
    dtsName: new FormControl('', Validators.required),
    channelName: new FormControl('', Validators.required),
    zoneName: new FormControl('', Validators.required),
  });

  getInfo() {
    let payload = {
      id: this.data.pageId
    };

    this.dtsService.getCoordinates(payload).subscribe((response: any) => {
      console.log(response);
      this.linesList = response.data.specificpage.lines;
      this.sensorsList=response.data.specificpage.sensors;
      this.connectedChannelIds = response.data.allPages.flatMap((page: any) =>
        page.lines.map((line: any) => line.channelId)
      );
      this.onGetDtslist();
      this.sensorsList.forEach(sensor => {
        if (sensor.type === 'smoke') {
          this.dtsService.getSmoke().subscribe((response: any) => {
            sensor.sensorOptions = response.data; 
            sensor.selectedSensor = sensor.sensorId; 
          });
        } else if (sensor.type === 'humidity') {
          this.dtsService.getHumidity().subscribe((response: any) => {
            sensor.sensorOptions = response.data; 
            sensor.selectedSensor = sensor.sensorId; 
          });
        } 
       
        else if (sensor.type === 'camera') {
          this.dtsService.getCamera().subscribe((response: any) => {
            if (response.success && Array.isArray(response.data)) {
              sensor.sensorOptions = response.data.flatMap((parent: { Cameras: any; }) => parent.Cameras || []);
            } else {
              sensor.sensorOptions = [];
            }
            
            console.log(sensor.sensorOptions);
            sensor.selectedSensor = sensor.sensorId; 
          });
        }
        
      });
    });
  }

  onGetDtslist() {
    this.dtsService.GetData().subscribe((response: any) => {
      this.DTSlist = response.data;
      this.linesList.forEach(line => {
        this.deviceId = line.dtsId;
        this.channelId = line.channelId;
        line.forwardDts = line.forwardtsName || line.dtsName || null;
        line.forwardDeviceId = line.forwardDtsId || line.dtsId || null;
        line.forwardChannelId = line.forwardChannelId || null;
        line.forwardChannel = line.forwardChannelName || '';
  
        // Reverse values
        line.reverseDts = line.reversedtsName || line.dtsName || null;
        line.reverseDeviceId = line.reverseDtsId || line.dtsId || null;
        line.reverseChannelId = line.reverseChannelId || null;
        line.reverseChannel = line.reverseChannelName || '';
      
      this.loadChannelsForLine(line, 'forward');
      this.loadChannelsForLine(line, 'reverse');
      });
    });
  }

  getChannellistForLine(line: any) {
    const channelBody = { deviceId: this.deviceId };
    this.dtsService.getChannelData(channelBody).subscribe((response: any) => {
      line.channelList = response.data;
      const defaultChannel = line.channelList.find((channel: any) => 
        channel.id === line.channelId);
      if (defaultChannel) {
        line.selectedChannelName = defaultChannel.channelName;
      }
    });
  }

 
  onDtsChange(selectedDtsName: string, line: any, direction: 'forward' | 'reverse') {
    console.log(selectedDtsName);
    if (selectedDtsName === null || selectedDtsName === '' || !selectedDtsName) {
      if (direction === 'forward') {
        line.forwardDts = null;
        line.forwardDeviceId = null;
        line.forwardChannel = null;
        line.forwardChannelId = null;
        line.forwardChannelList = [];
      } else {
        line.reverseDts = null;
        line.reverseDeviceId = null;
        line.reverseChannel = null;
        line.reverseChannelId = null;
        line.reverseChannelList = [];
      }
      return;
    }  
    const selectedDts = this.DTSlist.find(dts => dts.dtsName === selectedDtsName);
    if (selectedDts) {
      if (direction === 'forward') {
        line.forwardDts = selectedDts.dtsName;
        line.forwardDeviceId = selectedDts.id;
        line.forwardChannel = '';
        line.forwardChannelList = [];
        this.loadChannelsForLine(line, 'forward');
      } else {
        line.reverseDts = selectedDts.dtsName;
        line.reverseDeviceId = selectedDts.id;
        line.reverseChannel = '';
        line.reverseChannelList = [];
        this.loadChannelsForLine(line, 'reverse');
      }
    }
  }
  

  getChannellist() {
      const channelBody = { deviceId: this.deviceId };
      this.dtsService.getChannelData(channelBody).subscribe((response: any) => {
        this.Channelist = response.data; 
        console.log(this.Channelist)
      });
    
  }


  onDropdownFocus(currentChannelName: string) {
    if (!this.originalChannelName) {
      this.originalChannelName = currentChannelName;
      console.log('Original Channel Name stored:', this.originalChannelName);
    }
  }
  
  originalChannelName: string | null = null;
  
  onChannelChange(selectedChannelName: string, line: any, direction: 'forward' | 'reverse') {
          console.log(selectedChannelName)

    if (selectedChannelName === null || selectedChannelName === '' || !selectedChannelName) {
      if (direction === 'forward') {
        line.forwardChannel = null;
        line.forwardChannelId = null;
      } else {
        line.reverseChannel = null;
        line.reverseChannelId = null;
      }
      return;
    }  
    const list = direction === 'forward' ? line.forwardChannelList : line.reverseChannelList;
    const selectedChannel = list.find((ch: any) => ch.channelName === selectedChannelName);
  
    if (selectedChannel) {
      if (
        direction === 'forward' &&
        line.reverseDeviceId === line.forwardDeviceId &&
        line.reverseChannelId === selectedChannel.id
      ) {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: { flag: true, msg: 'Forward and Reverse Measurement cannot use the same DTS and Channel.' },
          disableClose: true
        });
        return; 
      }
  
      if (
        direction === 'reverse' &&
        line.forwardDeviceId === line.reverseDeviceId &&
        line.forwardChannelId === selectedChannel.id
      ) {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: { flag: true, msg: 'Forward and Reverse Measurement cannot use the same DTS and Channel.' },
          disableClose: true
        });
        return; 
      }
  
      if (this.connectedChannelIds.includes(selectedChannel.id)) {
        const dialogRef = this.dialog.open(ConfirmationdialogComponent, {
          width: '30%',
          data: {
            msg: 'This channel is already connected to another path. Do you want to continue?',
            heading: ''
          },
        });
  
        dialogRef.componentInstance.confirmClicked.subscribe(result => {
          if (result) {
            if (direction === 'forward') {
              line.forwardChannel = selectedChannel.channelName;
              line.forwardChannelId = selectedChannel.id;
            } else {
              line.reverseChannel = selectedChannel.channelName;
              line.reverseChannelId = selectedChannel.id;
            }
          }
          dialogRef.close();
        });
  
      } else {
        if (direction === 'forward') {
          line.forwardChannel = selectedChannel.channelName;
          line.forwardChannelId = selectedChannel.id;
        } else {
          line.reverseChannel = selectedChannel.channelName;
          line.reverseChannelId = selectedChannel.id;
        }
      }
    }
  }
  

    
  loadChannelsForLine(line: any, direction: 'forward' | 'reverse') {
    const deviceId = direction === 'forward' ? line.forwardDeviceId : line.reverseDeviceId;
    if (!deviceId) return;
  
    const channelBody = { deviceId };
  
    this.dtsService.getChannelData(channelBody).subscribe((response: any) => {
      const channels = response.data || [];
  
      if (direction === 'forward') {
        line.forwardChannelList = channels;
  
        if (line.forwardChannelId) {
          const selected = channels.find((c: any) => c.id === line.forwardChannelId);
          if (selected) {
            line.forwardChannel = selected.channelName;
          }
        }
  
      } else {
        line.reverseChannelList = channels;
  
        if (line.reverseChannelId) {
          const selected = channels.find((c: any) => c.id === line.reverseChannelId);
          if (selected) {
            line.reverseChannel = selected.channelName;
          }
        }
      }
    });
  }
  
  
  selectRow(sensor: any) {
    this.selectedRow = sensor;
    console.log(this.selectedRow);
    if (sensor.type === 'smoke') {
      this.dtsService.getSmoke().subscribe((response: any) => {
        sensor.sensorOptions = response.data; 
      });
    } else if (sensor.type === 'humidity') {
      this.dtsService.getHumidity().subscribe((response: any) => {
        sensor.sensorOptions = response.data;
      });
    } else if (sensor.type === 'camera') {
      this.dtsService.getCamera().subscribe((response: any) => {
        if (response.success && Array.isArray(response.data)) {
          sensor.sensorOptions = response.data.flatMap((parent: { Cameras: any; }) => parent.Cameras || []);
        } else {
          sensor.sensorOptions = [];
        }
        
       console.log(sensor.sensorOptions ) 
      });
    }
  }
  onSensorChange(selectedSensorId: number, sensor: any) {
    sensor.selectedSensor = selectedSensorId;
    }
  onApplyClick() {
    this.validationError = null;
    const invalidLine = this.linesList.find(line =>
      (line.forwardDeviceId && !line.forwardChannelId) ||
      (line.reverseDeviceId && !line.reverseChannelId)
    );
    if (invalidLine) {
      this.validationError = `Please select a channel for all mapped DTS (missing for Path: ${invalidLine.name}).`;
      return; 
    }
    const reverseWithoutForward = this.linesList.find(line =>
  line.reverseChannelId && !line.forwardChannelId
);

if (reverseWithoutForward) {
  this.validationError =
    `Reverse channel cannot be connected without a Forward channel (Path: ${reverseWithoutForward.name}).`;
  return;
}

    const payload = this.linesList.map(line => ({
  lineId: line.id,
  forwardChannelId: (typeof line.forwardChannelId !== 'undefined') ? line.forwardChannelId : '',
  reverseChannelId: (typeof line.reverseChannelId !== 'undefined') ? line.reverseChannelId : ''
}));

    this.dtsService.getConnected(payload).subscribe((response: any) => {
      if (response.success) {
        this.dialog.open(SuccessstatusComponent, {
          width: '25%',
          data: { flag: true, msg: "Fiber path connected successfully" },
          disableClose: true
        });
        this.hasAppliedChanges = true
        this.savebtnClicked.emit();
      } else {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: { flag: true, msg: response.message },
          disableClose: true
        });
      }
    },
    (error) => {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg:  error.message
        },
        disableClose: true
      });
    });
  }

  onCancelClick() {
    this.dialog.closeAll();
  }
  onNextClick(){
    console.log("nexttt")
this.stepper.next();
  }

  onSaveClick() {
    const payload = this.sensorsList
      .map(sensor => ({
        id: sensor.id,
 sensorId: (typeof sensor.selectedSensor !== 'undefined' ? sensor.selectedSensor : null)      }));
    
    console.log(payload);
    this.dtsService.getSensorConnect(payload).subscribe((response: any) => {
      console.log(response);
      if (response.success) {
        this.dialog.open(SuccessstatusComponent, {
          width: '25%',
          data: { flag: true, msg: "SensorIcons connected successfully" },
          disableClose: true
        });
        this.delay();
        this.hasAppliedChanges = true
        this.savebtnClicked.emit();
      } else {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: { flag: true, msg: response.message },
          disableClose: true
        });
      }
    });
  }
  

  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }
}
