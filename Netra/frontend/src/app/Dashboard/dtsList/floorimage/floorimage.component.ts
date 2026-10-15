import { Component, ElementRef, EventEmitter, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { MatDialog,MatDialogRef } from '@angular/material/dialog';
import { FloormappingService } from 'src/app/Service/floormapping.service';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { environment } from 'src/environment/environment';
import { SocketService } from 'src/app/Service/socket.service';
import { ZoneImageComponent } from '../zone-image/zone-image.component';
import { NestedTreeControl } from '@angular/cdk/tree';
import { MatTreeNestedDataSource } from '@angular/material/tree';
import { AlarmDataComponent } from '../alarm-data/alarm-data.component';
import { PopupstateService } from 'src/app/Service/popupstate.service';
import { SensorDetailsComponent } from '../sensor-details/sensor-details.component';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SharedService } from 'src/app/Service/shared.service';
import { AlarmAudioService } from 'src/app/Service/alarm-audio.service';

export interface DTS{
 
  id: any;
  dtsName: string;
  channelCount: number;
  
}
export interface Channel{
  channelName:any
}
export interface individualAlarmData{
  totalDtsCount: number,
  totalAlarmsCount: number,
  alarmStatusCount: {
      Pending: string,
      Escalate: number,
      Reset: string,
      Acknowledge: string
  },
  alarmTypeCount: {
      preAlarm: string,
      maxTemperatureAlarm: string,
      rateAlarm:string,
      deviationAlarm: number
  }
}
interface FoodNode {
  id: number; 
  name: string;
  children?: FoodNode[];
  labels?: Label[];
}
interface Label {
  id: number;
  name: string;
  width: number;
  height: number;
  top: number;
  left: number;
  fontsize: number;
  colour: string;
  pageId: number;
  parentId: number | null;
  _editBox?: { left: number; top: number; width: number; height: number }; // for click detection
}

export enum SensorIcon {
  Smoke = '../../../assets/DTS Smoke.svg',
  Humidity = '../../../assets/DTS Humidity.svg',
  Camera = '../../../assets/DTS Camera.svg'
}
@Component({
  selector: 'app-floorimage',
  templateUrl: './floorimage.component.html',
  styleUrls: ['./floorimage.component.scss'],
})
export class FloorimageComponent implements OnInit {
  @Output() openDtsDetails: EventEmitter<void> = new EventEmitter<void>();
  @Output() individualAlarmDataChange: EventEmitter<any> = new EventEmitter<any>();
  @ViewChild('canvasElement', { static: true })
  canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasElement', { static: true }) canvasElement!: ElementRef<HTMLCanvasElement>;

  @ViewChild('imageElement', { static: true })
  image!: ElementRef<HTMLImageElement>;
  private ctx!: CanvasRenderingContext2D;
  treeControl = new NestedTreeControl<FoodNode>(node => node.children);
  dataSource = new MatTreeNestedDataSource<FoodNode>();
  TREE_DATA:any
  private tooltipElement: HTMLDivElement | null = null;
  showDtsDetails:boolean=false;
  DTSlist :DTS[]=[];
  Channelist: Channel[]=[]
  individualAlarmData: any;
  imageUrl: any;
  selectedFileName:any
  selectedFiles:any
  deviceId: any;
  dtsName: any;
  channelId: any;
  channelName: any;
  channelCoordinates: any[] = [];
  alarmPositions:any[]=[];
  fibreBreakAlarmPosition:any[]=[]
  sensors:any[] = [];
  socket:any
  selectedDTSImageUrl: any;
  selectedPageId: any;
  selectedImageUrl: string | null = null;
  selectedPageName:any
  selectedNode: FoodNode | null = null;
  lineId: any;
  alarmData: any;
  private scale: number = 1;
  private scaleFactor: number = 1;
  isPopupOpen = false;
  private baseWidth: number = 0; 
  private baseHeight: number = 0; 
  selectedcameraid: any;
  lastBlinkTime = 0; 
  blinkInterval = 500; 
  visible = true; 
  currentTab: string = 'Dashboard';
  locatedAlarmPoints: any[] = [];
  locateData: any[] = [];
  locateIconImage: HTMLImageElement | undefined;
  activePopupCount = 0; 
  sensoralarm: boolean=false;
  labels: any[] = [];
private dashboardDialogs: MatDialogRef<any>[] = [];

  constructor(private floorService: FloormappingService, private readonly dtsService:DtsManagementService,
   private dashboardservice:DashboardService,
    private readonly dialog:MatDialog,
  private readonly socketService:SocketService,
  public elementRef: ElementRef,
  private popupStateService: PopupstateService,
private sharedService:SharedService,
private alarmAudioService: AlarmAudioService,
) {
    
    }

  ngOnInit(): void {
    this.onGetDtslist();
    this.onGetPageList();
    this.getSocketData();
    this.getLiveStream();

  this.sharedService.alarmCleared$.subscribe(() => {
    console.log('Alarm cleared: reloading canvas...');
    this.fetchCoordinates(); 
  });
  fetch('assets/locationPin.svg')
  .then(response => response.text())
  .then(svgText => {
    const coloredSvg = svgText
      .replace(/fill=".*?"/g, '') 
      .replace('<svg', '<svg fill="green"'); 

    const img = new Image();
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(coloredSvg);

    img.onload = () => {
      this.locateIconImage = img;
    };
  });
    this.sharedService.locateData$.subscribe(data => {
      if (data) {
        this.locateData.push(data);
        console.log("Received locate data:", this.locateData);
    
        const alarmId = data.alarmId;
    
        const matchedAlarm = this.alarmPositions.find(alarm => alarm.id === alarmId);
        const matchedFiberBreak = this.fibreBreakAlarmPosition.find(alarm => alarm.id === alarmId);
        const sensorAlarm=this.sensors.find(alarm=>alarm.id===alarmId)
        if (matchedAlarm) {
          console.log("Matched alarm found in alarmPositions:", matchedAlarm);
          this.locatedAlarmPoints.push(matchedAlarm.alarmPoint);
        this.drawAlarmPoints()
          
        } else if (matchedFiberBreak) {
          console.log("Matched alarm found in fibreBreakAlarmPosition:", matchedFiberBreak);
          this.locatedAlarmPoints.push(matchedFiberBreak.alarmPoint);
          console.log(this.locatedAlarmPoints)
        this.drawAlarmPoints()
          
        }
        else if(sensorAlarm){
          
          this.locatedAlarmPoints.push({ x: sensorAlarm.x, y: sensorAlarm.y })
this.drawSensors();
          console.log("Matched alarm found in alarmPositions:",this. locatedAlarmPoints);
 
        } else {
          console.warn("No matching alarm found for alarmId:", alarmId);
          this.locatedAlarmPoints = [];
        }
      }})
    setInterval(() => {
      this.drawAlarmPoints();
    }, 100);   }
  ngAfterViewInit() {
    this.ctx = this.canvas.nativeElement.getContext('2d')!;
    this.canvas.nativeElement.addEventListener('mousemove', this.onMouseMove.bind(this));
    this.canvas.nativeElement.addEventListener('click', this.onClick.bind(this));
    this.image.nativeElement.onload = () => {
      this.draw();
     
    };
  }
 onClickActionIcon() {
    this.showDtsDetails = !this.showDtsDetails;
    this.openDtsDetails.emit();
    console.log("click")
  }
  onGetDtslist(){
    this.dtsService.GetData().subscribe((response:any)=>{
      this.DTSlist=response.data
      console.log(response)
   if (this.DTSlist.length > 0) {
    const defaultDts = this.DTSlist[0]; 
    this.selectDts(defaultDts);
     
    }
   })
     
  }
  selectDts(element:any) {
 
    this.deviceId=element.id
    this.dtsName=element.dtsName;

    }
  
      onGetAlarmDetails(){
        this.dashboardservice.getDTSDetails({deviceId:this.deviceId}).subscribe((response:any)=>{
          this.individualAlarmData=response.data;
          console.log(this.individualAlarmData,"responsedat")
          const dataWithDtsName = {
            dtsName: this.dtsName,
            individualAlarmData: this.individualAlarmData
        };
          this.dashboardservice.setIndividualAlarmData(dataWithDtsName);
        })
      }

      onPageClick(node: any) {
       this.clearTooltip();
        this.selectedNode = node;
        this.scaleFactor = 1;
      
        const canvas = this.canvas.nativeElement;
        const parentContainer = canvas.parentElement;
      
        canvas.width = this.baseWidth;
        canvas.height = this.baseHeight;
      
        // Clear CSS transform
        canvas.style.transform = 'scale(1)';
        canvas.style.transformOrigin = 'top left';
      
        // Reset canvas transformations
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, canvas.width, canvas.height);
      
        // Ensure parent container scrollbars work properly
        if (parentContainer) {
          parentContainer.style.overflow = 'auto';
        }
      
        // Load the new page content
        this.selectPage(node);
      }
      
 selectPage(page: any) {
  this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height);

  this.selectedNode = {
    ...page,
    backgroundColor: page.backgroundColor || '#ffffff'  
  };
    this.selectedPageId = page.id;
    this.selectedPageName = page.name;
    this.stopAllBlinking();
    this.sensors=[];
    this.channelCoordinates = [];
    this.alarmPositions=[];
    this.labels=[];
    this.locatedAlarmPoints=[];

      const canvasEl = this.canvas.nativeElement;

    const container = canvasEl.parentElement;
      if (this.canvas && page.backgroundColor) {
        this.canvas.nativeElement.style.backgroundColor = page.backgroundColor;
            }
    if (page.imageUrl) {
      this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height); 
      this.selectedImageUrl = environment.imageUrl + page.imageUrl;
      console.log(this.selectedImageUrl)
      this.fetchCoordinates();
    } else {
      this.selectedImageUrl = null;
      this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height); 
      this.fetchCoordinates();

    }
  }

  
      hasChild = (_: number, node: FoodNode) => !!node.children && node.children.length > 0;
      onGetPageList(){
        this.dtsService.getPageList().subscribe((response:any)=>{
          console.log(response)
          this.TREE_DATA=response.data
          this.dataSource.data = this.TREE_DATA;
          if (this.TREE_DATA.length > 0) {
            const firstPage = this.TREE_DATA[0];
            this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height); 

            this.selectPage(firstPage);
          }         
         })
      }
      fetchCoordinates(): void {
        this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height); 

        const payload = {
          id: this.selectedPageId
        };
                const canvas = this.canvasElement.nativeElement;
  

        this.dashboardservice.getChannelCoordinates(payload).subscribe({
          next: (response: any) => {
            const specificPage = response.data.page;
            // this.labels = specificPage.labels || [];
            const canvasWidth = specificPage.width || 1500;
const canvasHeight = specificPage.height || 600;
//             this.labels = (specificPage.labels || []).map((label: any) => ({
//   ...label,
//   left: label.left * canvasWidth,
//   top: label.top * canvasHeight,
//   width: label.width ,
//   height: label.height
// }));
this.labels = (specificPage.labels || []).map((label: any) => {

  const normalized = this.normalizeXY(label.left, label.top, canvasWidth, canvasHeight);

  return {
    ...label,
    left: normalized.x * canvasWidth,
    top: normalized.y * canvasHeight,
    width: label.width,
    height: label.height
  };
});
            console.log('Loaded labels:', this.labels);
            
            if (
              (!response.data.data.some((g: any) => g.alarmPositions?.length > 0)) &&
              (!response.data.data.some((g: any) => g.fibreBreakAlarmPosition?.length > 0))
            ) {
              // this.dialog.closeAll();
              this.dashboardDialogs.forEach(ref => ref.close());
this.dashboardDialogs = [];
              this.popupStateService.clearPopups();
            }
            this.channelCoordinates = [];
            this.alarmPositions = [];
            this.fibreBreakAlarmPosition=[]
            this.sensors = [];

      //       response.data.page.lines.forEach((line: any) => {
      //         // Forward points (if any)
      //         if (line.forwardPoints && line.forwardPoints.length > 0) {
      //           this.channelCoordinates.push({
      //             points: line.forwardPoints,
      //             id: line.id,
      //             channelId: line.forwardChannelId,   // keep forward channel
      // direction: 'forward',
      //             fiberColour: line.fiberColour || '#014fa2',
      //             fiberThickness: line.fiberThickness || 3
      //           });
      //         }
            
      //         // Reverse points (if any)
      //         if (line.reversePoints && line.reversePoints.length > 0) {
      //           this.channelCoordinates.push({
      //             points: line.reversePoints,
      //             id: line.id,
      //             channelId: line.reverseChannelId,   // keep reverse channel
      //             direction: 'reverse',
      //             fiberColour: line.fiberColour || '#014fa2',
      //             fiberThickness: line.fiberThickness || 3
      //           });
      //         }
      //       });
//           response.data.page.lines.forEach((line: any) => {

//   if (line.forwardPoints?.length > 0) {
//     const scaledForward = line.forwardPoints.map((p: any) => ({
//       ...p,
//       x: p.x * canvasWidth,
//       y: p.y * canvasHeight
//     }));

//     this.channelCoordinates.push({
//       points: scaledForward,
//       id: line.id,
//       channelId: line.forwardChannelId,
//       direction: 'forward',
//       fiberColour: line.fiberColour || '#014fa2',
//       fiberThickness: line.fiberThickness || 3
//     });
//   }

//   if (line.reversePoints?.length > 0) {
//     const scaledReverse = line.reversePoints.map((p: any) => ({
//       ...p,
//       x: p.x * canvasWidth,
//       y: p.y * canvasHeight
//     }));

//     this.channelCoordinates.push({
//       points: scaledReverse,
//       id: line.id,
//       channelId: line.reverseChannelId,
//       direction: 'reverse',
//       fiberColour: line.fiberColour || '#014fa2',
//       fiberThickness: line.fiberThickness || 3
//     });
//   }
// });  
response.data.page.lines.forEach((line: any) => {

  if (line.forwardPoints?.length > 0) {
    const scaledForward = line.forwardPoints.map((p: any) => {

      const normalized = this.normalizeXY(p.x, p.y, canvasWidth, canvasHeight);

      return {
        ...p,
        x: normalized.x * canvasWidth,
        y: normalized.y * canvasHeight
      };
    });

    this.channelCoordinates.push({
      points: scaledForward,
      id: line.id,
      channelId: line.forwardChannelId,
      direction: 'forward',
      fiberColour: line.fiberColour || '#014fa2',
      fiberThickness: line.fiberThickness || 3
    });
  }

  if (line.reversePoints?.length > 0) {
    const scaledReverse = line.reversePoints.map((p: any) => {

      const normalized = this.normalizeXY(p.x, p.y, canvasWidth, canvasHeight);

      return {
        ...p,
        x: normalized.x * canvasWidth,
        y: normalized.y * canvasHeight
      };
    });

    this.channelCoordinates.push({
      points: scaledReverse,
      id: line.id,
      channelId: line.reverseChannelId,
      direction: 'reverse',
      fiberColour: line.fiberColour || '#014fa2',
      fiberThickness: line.fiberThickness || 3
    });
  }

});
      console.log(this.channelCoordinates)
            let alarmIndex = 0;
            let hasAnyAlarms = false;
           
            this.alarmPositions = [];
            this.fibreBreakAlarmPosition = []; 
            let hasCameraSensor = false;
            response.data.data.forEach((alarmGroup: any) => {
              // Forward alarms
  //             if (Array.isArray(alarmGroup.forwardAlarms) && alarmGroup.forwardAlarms.length > 0) {
  //               alarmGroup.forwardAlarms.forEach((alarm: any) => {
  //                 this.alarmPositions.push({
  //                   ...alarm,
  //                    alarmPoint: {
  //   ...alarm.alarmPoint,
  //   x: alarm.alarmPoint.x * canvasWidth,
  //   y: alarm.alarmPoint.y * canvasHeight
  // },
  //                   direction: 'forward'
  //                 });
  //                                 hasAnyAlarms = true;

  //                 this.alarmAudioService.triggerBeep();
  //                 this.onAlarmReceived(alarm);
  //               });
  //             }
            
  //             // Reverse alarms
  //             if (Array.isArray(alarmGroup.reverseAlarms) && alarmGroup.reverseAlarms.length > 0) {
  //               alarmGroup.reverseAlarms.forEach((alarm: any) => {
  //                 this.alarmPositions.push({
  //                   ...alarm,
  //                    alarmPoint: {
  //   ...alarm.alarmPoint,
  //   x: alarm.alarmPoint.x * canvasWidth,
  //   y: alarm.alarmPoint.y * canvasHeight
  // },
  //                   direction: 'reverse'
  //                 });
  //                                 hasAnyAlarms = true;

  //                 this.alarmAudioService.triggerBeep();
  //                 this.onAlarmReceived(alarm);
  //               });
  //             }
  alarmGroup.forwardAlarms.forEach((alarm: any) => {

  const normalized = this.normalizeXY(
    alarm.alarmPoint.x,
    alarm.alarmPoint.y,
    canvasWidth,
    canvasHeight
  );

  this.alarmPositions.push({
    ...alarm,
    alarmPoint: {
      ...alarm.alarmPoint,
      x: normalized.x * canvasWidth,
      y: normalized.y * canvasHeight
    },
    direction: 'forward'
  });

  hasAnyAlarms = true;
  this.alarmAudioService.triggerBeep();
  this.onAlarmReceived(alarm);
});
alarmGroup.reverseAlarms.forEach((alarm: any) => {

  const normalized = this.normalizeXY(
    alarm.alarmPoint.x,
    alarm.alarmPoint.y,
    canvasWidth,
    canvasHeight
  );

  this.alarmPositions.push({
    ...alarm,
    alarmPoint: {
      ...alarm.alarmPoint,
      x: normalized.x * canvasWidth,
      y: normalized.y * canvasHeight
    },
    direction: 'reverse'
  });

  hasAnyAlarms = true;
  this.alarmAudioService.triggerBeep();
  this.onAlarmReceived(alarm);
});
            });
            
            console.log(this.alarmPositions,"alarmsssssssss..........")
            if (!hasAnyAlarms) {
              // this.dialog.closeAll();
              this.dashboardDialogs.forEach(ref => ref.close());
this.dashboardDialogs = [];
              this.popupStateService.clearPopups();
            }
         
          response.data.page.sensors.forEach((sensor: any) => {
            let isDisabled = false;
  let alarmId = null;
            if (sensor.associatedSensor?.alarm) {
              if (sensor.associatedSensor.alarm.temperature || sensor.associatedSensor.alarm.humidity) {
                const tempAlarm = sensor.associatedSensor.alarm.temperature;
                const humAlarm = sensor.associatedSensor.alarm.humidity;
          
                if (tempAlarm) {
                  isDisabled = tempAlarm.isDisabled;
                  alarmId = tempAlarm.id;
                }
                if (humAlarm) {
                  isDisabled = humAlarm.isDisabled;
                  alarmId = humAlarm.id;
                }
              }
              else {
                isDisabled = sensor.associatedSensor.alarm.isDisabled;
                alarmId = sensor.associatedSensor.alarm.id;
              }}
            // const sensorObj = {
            //   x: sensor.x*canvasWidth,
            //   y: sensor.y*canvasHeight,
            //   type: sensor.type,
            //   status: sensor.associatedSensor ? sensor.associatedSensor.status : 'Unknown',
            //   sensorData: sensor.associatedSensor,
            //   isDisabled: isDisabled,
            //   id: alarmId,
            //   blinkInterval: null, 
            // };
          const normalized = this.normalizeXY(sensor.x, sensor.y, canvasWidth, canvasHeight);

const sensorObj = {
  x: normalized.x * canvasWidth,
  y: normalized.y * canvasHeight,
  type: sensor.type,
  status: sensor.associatedSensor ? sensor.associatedSensor.status : 'Unknown',
  sensorData: sensor.associatedSensor,
  isDisabled: isDisabled,
  id: alarmId,
  blinkInterval: null,
};
            this.sensors.push(sensorObj);
             if (sensorObj.type === 'camera' || sensorObj.status === 'Camera' || sensorObj.sensorData?.type === 'camera') {
                 hasCameraSensor = true;
  }
            if (sensorObj.status === 'Fire' || sensorObj.status === 'Alarm') {
              console.log(sensorObj)
              this.alarmAudioService.triggerBeep();

              this.onAlarmReceived(sensorObj);
            }

          });

          if (hasAnyAlarms || hasCameraSensor) {
  this.getLiveStream();
}
      this.baseWidth = specificPage.width ||1500;
      this.baseHeight = specificPage.height||600;
      // const canvas = this.canvasElement.nativeElement;
      canvas.width = specificPage.width ||1500;
      canvas.height = specificPage.height||600;
      console.log(canvas.height,canvas.width)
      canvas.style.transform = 'scale(1)';
      canvas.style.transformOrigin = 'top left';

      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);

      this.ctx.fillRect(0, 0, canvas.width, canvas.height);
            this.draw(); 
          },

          error: (error: any) => {
            const img = this.image.nativeElement;
            // this.ctx.drawImage(
            //   img,
            //   0,
            //   0,
            //   this.canvas.nativeElement.width,
            //   this.canvas.nativeElement.height
            // );
            console.error('Error fetching zones:', error);
          },
        });
      }
   
      onAlarmReceived(alarmData: any) {
        
        if (alarmData.isDisabled) {
          return;
        }
      
        const uniqueKey = alarmData.sensorData
  ? `sensor-${alarmData.sensorData.id}-${alarmData.status}`
  : `${alarmData.alarmPosition}-${alarmData.alarmType}-${alarmData.dateTime}-${alarmData.alarmValue}`;

        if (this.popupStateService.hasPopup(uniqueKey)) {
          return;
        }
      
        console.log(`Opening popup for alarm with key ${uniqueKey}`);
        this.popupStateService.addPopup(uniqueKey);
        const footerEl = document.querySelector('.custom-footer') as HTMLElement;
        const footerHeight = footerEl?.offsetHeight || 60; 
        
        const popupHeight = 70;  
        const spacing = 25;      
        
        const positionFromBottom = footerHeight + (this.activePopupCount * (popupHeight + spacing));
        
        const offset = 75;
        const uniqueId = `alarm-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const dialogRef = this.dialog.open(AlarmDataComponent, {
          id: uniqueId,
          width: '300px',
          height:'auto',
          data: alarmData,
          position: { bottom: `${positionFromBottom}px`, right: '0px' },
          hasBackdrop: false,
          panelClass: `alarm-dialog` 
        });
        this.dashboardDialogs.push(dialogRef);

        dialogRef.componentInstance.dialogRef = dialogRef;
        this.popupStateService.addPopupRef(dialogRef);

      
        this.activePopupCount++; 
        const timeoutId = setTimeout(() => {
          if (dialogRef) {
            dialogRef.close();
          }
        }, 10000); 
        dialogRef.afterClosed().subscribe(() => {
          console.log(`Popup for alarm with key ${uniqueKey} was closed.`);
          clearTimeout(timeoutId);
          this.popupStateService.removePopup(uniqueKey);
          this.popupStateService.removePopupRef(dialogRef);
          this.activePopupCount--; 
           this.dashboardDialogs = this.dashboardDialogs.filter(d => d !== dialogRef);
        });
      }
      
      draw() {
        const canvas = this.canvas.nativeElement;
  const ctx = this.ctx;
        this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height);
    
        const img = this.image.nativeElement;
         if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(
      img,
      0,
      0,
      canvas.width,
      canvas.height
    );
  }
          this.drawChannelLines();
        this.drawSensors();
        this.drawLabels();

        this.drawAlarmPoints();


      }
     
      drawChannelLines() {
        if (this.channelCoordinates.length > 0) {
      
          this.channelCoordinates.forEach(channel => {
            const channelPoints = channel.points;
            if (channelPoints.length > 0) {
              this.ctx.beginPath();
              const startPoint = channelPoints[0];
              this.ctx.moveTo(startPoint.x, startPoint.y); 
              
              for (let i = 1; i < channelPoints.length; i++) {
                const point = channelPoints[i];
                this.ctx.lineTo(point.x, point.y);  
              }
              this.ctx.strokeStyle = channel.fiberColour;
              this.ctx.lineWidth = (channel.fiberThickness || 3) / this.scaleFactor;
              
              this.ctx.stroke();
      
              channelPoints.forEach((point: { x: number; y: number }) => {
                this.ctx.fillStyle = channel.fiberColour || '#014fa2'
                 this.ctx.beginPath();
                this.ctx.arc(point.x, point.y, 5 / this.scaleFactor, 0, Math.PI * 2);
                this.ctx.fill();
              });
            }
          });
        }
      }
 

drawAlarmPoints() {
  const flashInterval = 1000; 
  const currentTime = Date.now();

  this.drawChannelLines(); 

  //  Draw all alarms (forward + reverse in one place)
  if (this.alarmPositions.length > 0) {
    this.alarmPositions.forEach((alarm) => {
      if (alarm.isDisabled) return;


      const alarmPoint = alarm.alarmPoint;

      // Blink effect
      const activePhase = currentTime % flashInterval < flashInterval / 2;

      if (alarm.alarmType === 'Fibre Break') {
        //  Fibre Break → circle + cross
        const crossSize = 12;
        this.ctx.strokeStyle = activePhase ? 'red' : '#df2e2e';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(alarmPoint.x, alarmPoint.y, 9, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.moveTo(alarmPoint.x - crossSize / 2, alarmPoint.y - crossSize / 2);
        this.ctx.lineTo(alarmPoint.x + crossSize / 2, alarmPoint.y + crossSize / 2);
        this.ctx.moveTo(alarmPoint.x + crossSize / 2, alarmPoint.y - crossSize / 2);
        this.ctx.lineTo(alarmPoint.x - crossSize / 2, alarmPoint.y + crossSize / 2);
        this.ctx.stroke();
      } else {
        //  Normal alarm → circle + dot
        this.ctx.strokeStyle = activePhase ? 'red' : '#df2e2e';
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(alarmPoint.x, alarmPoint.y, 9, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.fillStyle = activePhase ? 'red' : '#df2e2e';
        this.ctx.beginPath();
        this.ctx.arc(alarmPoint.x, alarmPoint.y, 5, 0, Math.PI * 2);
        this.ctx.fill();
      }
    });
  }

  //  Located Alarm Icon Drawing
  if (this.locatedAlarmPoints.length && this.locateIconImage instanceof HTMLImageElement) {
    const iconSize = 35 * this.scale;

    this.locatedAlarmPoints.forEach(point => {
      const scaledX = point.x * this.scale;
      const scaledY = point.y * this.scale;
      const iconX = scaledX - iconSize / 2;
      const iconY = scaledY - iconSize;

      this.ctx.drawImage(this.locateIconImage!, iconX, iconY, iconSize, iconSize);
      point._iconBox = { x: iconX, y: iconY, width: iconSize+5, height: iconSize+5 };
    });
  }
}

    drawSensors() {
     if (this.sensors.length > 0) {
console.log(this.sensors)
    this.canvas.nativeElement.removeEventListener('click', this.onCanvasClick);
    this.canvas.nativeElement.addEventListener('click', this.onCanvasClick.bind(this));

 

    this.sensors.forEach(sensor => {
      if (sensor.isDisabled) {
        return;
      }
      if (this.locatedAlarmPoints.length && this.locateIconImage  instanceof HTMLImageElement) {
        const iconSize = 35 * this.scale;
      
        this.locatedAlarmPoints.forEach(point => {
          console.log(point)
          const scaledX = point.x * this.scale;
          const scaledY = point.y * this.scale;
          const iconX = scaledX - iconSize / 2;
          const iconY = scaledY - iconSize;
      
          this.ctx.drawImage(this.locateIconImage!, iconX, iconY, iconSize, iconSize);
        });
      }
      const iconKey = sensor.type.charAt(0).toUpperCase() + sensor.type.slice(1) as keyof typeof SensorIcon;
      const iconSrc = SensorIcon[iconKey];

      fetch(iconSrc)
        .then(response => response.text())
        .then(svgText => {
          let color = 'grey';
          let shouldBlink = false;

          if (sensor.status === 'Alarm' || sensor.status === 'Fire') {
            color = 'red';
            shouldBlink = true;
          } else if (sensor.status === 'Connection Failure') {
            color = 'grey';
          } else if (sensor.status === 'Available' || sensor.status === 'Normal') {
            color = 'green';
          } else if (
            sensor.status === 'Fault' ||
            sensor.status === 'Device Fault' ||
            sensor.status === 'Device Missing' ||
            sensor.status === 'Pre Alarm' ||
            sensor.status === 'Same Address Fault' ||
            sensor.status === 'Loop Card Missing' ||
            sensor.status === 'Supervisory'
          ) {
            color = 'yellow';
          }

          svgText = svgText.replace('currentColor', color);

          const img = new Image();
          img.src = 'data:image/svg+xml;base64,' + btoa(svgText);

          img.onload = () => {
            sensor.image = img; 
            sensor.shouldBlink = shouldBlink;
            const size = 35; 
  sensor._iconBox = {
    x: sensor.x * this.scale,
    y: sensor.y * this.scale,
    width: size,
    height: size
  };
          };
        })
        .catch(err => console.warn(`Failed to load or modify sensor icon: ${iconSrc}`, err));
    });

    this.startBlinkingAnimation();
  }
 
}
drawLabels() {

  this.labels.forEach((label: any) => {
    const x = label.left *this.scale;
    const y = label.top * this.scale;

    const padding = 8;
    const fontSize = label.fontsize || 14;

    const isLink = !!label.parentId;
    const fontStyle = isLink ? 'bold' : '';
    const fontColor = label.colour || '#000000';

    this.ctx.font = `${fontStyle} ${fontSize}px Arial`;
    this.ctx.fillStyle = fontColor;

    const textWidth = this.ctx.measureText(label.name).width;
    const h = label.height *this. scale;
    const w = Math.max(textWidth + padding * 2, label.width * this.scale);

    this.ctx.fillStyle = 'transparent';
    this.ctx.fillRect(x, y, w, h);
   
    const textX = x + padding;   
    const textY = y + h / 2;

    this.ctx.font = `${fontStyle} ${fontSize}px Arial`;
    this.ctx.fillStyle = fontColor;
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label.name, textX, textY);

    if (isLink) {
      const underlineY = textY + fontSize * 0.25;
      const underlineWidth = this.ctx.measureText(label.name).width;
      this.ctx.beginPath();
      this.ctx.strokeStyle = 'blue';
      this.ctx.lineWidth = 1.5;
      this.ctx.moveTo(textX, underlineY);                       
  this.ctx.lineTo(textX + underlineWidth, underlineY); 
      this.ctx.stroke();

      label._textBox = {
        x: x,
        y: y,
        width: w,
        height: h
      };
    }
  });
}

startBlinkingAnimation() {
  const blink = (timestamp: number) => {
    if (!this.sensors || !this.ctx) return;

    if (timestamp - this.lastBlinkTime >= this.blinkInterval) {
      this.visible = !this.visible; 
      this.lastBlinkTime = timestamp;
    }

        this.draws(); 

    requestAnimationFrame(blink);
  };

  requestAnimationFrame(blink);
}

draws() {
  const ctx = this.ctx;
  if (!ctx) return;
  this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height);
  const img = this.image.nativeElement;
    if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, 0, 0, this.baseWidth, this.baseHeight);
  }
  this.drawChannelLines();
  this.drawAlarmPoints();
this.drawLabels();
  this.sensors.forEach(sensor => {
    if (!sensor.image) return; 

    if (sensor.shouldBlink && !this.visible) return; 

    this.ctx.drawImage(sensor.image, sensor.x * this.scale, sensor.y * this.scale, 35, 35);
  });
}
 
    stopAllBlinking() {
      this.sensors.forEach(sensor => {
        if (sensor.blinkRequest) {
          cancelAnimationFrame(sensor.blinkRequest);
          sensor.blinkRequest = null;
        }
      });
      this.sensors = [];
    }
  
      clearAlarmPointsArea() {
        const radius = 11; 
        
        this.alarmPositions.forEach((alarm) => {
          const { x, y } = alarm.alarmPoint;
          this.clearCircle(x, y, radius);
        });
      
        this.fibreBreakAlarmPosition.forEach((alarm) => {
          const { x, y } = alarm.alarmPoint;
          this.clearCircle(x, y, radius);
        });
      }
      clearCircle(x: number, y: number, radius: number) {
        const img = this.image.nativeElement; 
        const canvas = this.canvas.nativeElement;
    
        const clearX = x - radius;
        const clearY = y - radius;
        const clearWidth = radius * 2;
        const clearHeight = radius * 2;
    
        const xPos = (canvas.width / 2) - (img.width / 2) * this.scale;
        const yPos = (canvas.height / 2) - (img.height / 2) * this.scale;
       
        this.ctx.drawImage(
            img,                       
            (clearX - xPos) / this.scale, 
            (clearY - yPos) / this.scale, 
            clearWidth / this.scale,  
            clearHeight / this.scale,  
            clearX, clearY,           
            clearWidth, clearHeight   
        );
    }
      
      
      onCanvasClick(event: MouseEvent) {
        if (this.isPopupOpen) {
          return; 
        }
       const rect = this.canvas.nativeElement.getBoundingClientRect();

const scaleX = this.canvas.nativeElement.width / rect.width;
const scaleY = this.canvas.nativeElement.height / rect.height;

const canvasX = (event.clientX - rect.left) * scaleX;
const canvasY = (event.clientY - rect.top) * scaleY;     
    console.log(canvasX,canvasY)
        this.sensors.forEach(sensor => {
          console.log(sensor)
          if (canvasX >= sensor.x && canvasX <= sensor.x + 40 &&
              canvasY >= sensor.y && canvasY <= sensor.y + 40) {
            if (sensor.type === "humidity" || sensor.type === "smoke") {
              this.openSensorPopup(sensor);
            } else if (sensor.type === "camera") {
              this.openCameraLive(sensor);

            }        
            }
        });
      }

private openCameraDialogs: Map<number, MatDialogRef<any>> = new Map<number, MatDialogRef<any>>();

openCameraLive(sensor: any) {
  const cameraId = typeof sensor === 'number' ? sensor : sensor?.sensorData?.id;

  if (cameraId === undefined || cameraId === null) {
    console.warn('No valid camera ID found for popup.');
    return;
  }

  // If there's already a dialog for this camera
  const existing = this.openCameraDialogs.get(cameraId);
  if (existing) {
    console.log(`Camera popup for ID ${cameraId} already open.`);

    // If RoomviewComponent instance exists on dialogRef
    const comp = (existing as any).componentInstance;
    if (comp) {
      // If minimized -> restore (toggleMinimize already restarts stream)
      if (comp.isMinimized) {
        console.log(`Restoring minimized camera popup for ID ${cameraId}`);
        // call the component's toggleMinimize() which handles re-creating the stream
        if (typeof comp.toggleMinimize === 'function') {
          comp.toggleMinimize();
        } else if (typeof comp.getcamerastatus === 'function') {
          // fallback: explicitly request camera status/stream
          comp.getcamerastatus();
        }
      }

      try {
        // add temporary panel class to highlight / raise z-index
         existing.addPanelClass('bring-to-front');
      setTimeout(() => existing.removePanelClass('bring-to-front'), 800);
      } catch (err) {
        // not critical if updatePosition / classes fail
        console.warn('Could not bring dialog to front', err);
      }
    }
    return; // don't open a second dialog
  }

  console.log(`Opening camera popup for ID ${cameraId}`);

  const dialogRef = this.dialog.open(RoomviewComponent, {
    data: { cameraId: cameraId },
    hasBackdrop: false,
    disableClose: true,
  });

  this.openCameraDialogs.set(cameraId, dialogRef);

  dialogRef.afterClosed().subscribe(() => {
    console.log(`Camera popup for ID ${cameraId} closed.`);
    this.openCameraDialogs.delete(cameraId);
  });
}

      openSensorPopup(sensor: any) {
        this.isPopupOpen = true;
        console.log("open")
        const dialogRef = this.dialog.open(SensorDetailsComponent, {
          width: '35%',
          height: '35%',
          data: { 
            sensorDetails: sensor
          },
          disableClose: true
        });
        dialogRef.afterClosed().subscribe(() => {
          this.isPopupOpen = false;
        });
      }
      
    onMouseMove(event: MouseEvent) {
        this.clearTooltip();
const rect = this.canvas.nativeElement.getBoundingClientRect();

const scaleX = this.canvas.nativeElement.width / rect.width;
const scaleY = this.canvas.nativeElement.height / rect.height;

const mouseX = (event.clientX - rect.left) * scaleX;
const mouseY = (event.clientY - rect.top) * scaleY;
        const hoveringLabel = this.labels.find(label => {
          if (!label.parentId || !label._textBox) return false;
          const { x, y, width, height } = label._textBox;
          return (
            mouseX >= x &&
            mouseX <= x + width &&
            mouseY >= y &&
            mouseY <= y + height
          );
        });
      
        if (hoveringLabel) {
          this.canvas.nativeElement.style.cursor = 'pointer';
        } else {
          this.canvas.nativeElement.style.cursor = 'default';
        }
      
        let tooltipShown = false;
       
     
        if (this.locatedAlarmPoints?.length) {
          this.locatedAlarmPoints.forEach(point => {
            if (point._iconBox &&
                mouseX >= point._iconBox.x &&
                mouseX <= point._iconBox.x + point._iconBox.width &&
                mouseY >= point._iconBox.y &&
                mouseY <= point._iconBox.y + point._iconBox.height) {
              
              // find matching alarm details
              const matchedAlarm = this.alarmPositions.find(
                alarm =>
                  alarm.alarmPoint.x === point.x &&
                  alarm.alarmPoint.y === point.y
              );

              if (matchedAlarm) {
                tooltipShown = true;
                this.showTooltip(matchedAlarm, event, false);
              }
            }
          });
        }
      
        this.alarmPositions.forEach(alarm => {
          if (alarm.isDisabled || alarm.endTime) return;
          const point = alarm.alarmPoint;
        
          const distance = Math.sqrt(
            Math.pow(mouseX - point.x, 2) + Math.pow(mouseY - point.y, 2)
          );
        
          if (distance < 5) {
            tooltipShown = true;
        const POSITION_TOLERANCE = 5; 
          
            const alarmsAtSamePos = this.alarmPositions.filter(a => {
  if (a.isDisabled) return false;
  const dx = a.alarmPoint.x - alarm.alarmPoint.x;
  const dy = a.alarmPoint.y - alarm.alarmPoint.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance <= POSITION_TOLERANCE;
});
        
            //  Pick one forward + one reverse only
            const groupedAlarms: any[] = [];
            const fwAlarm = alarmsAtSamePos.find(a => a.direction === 'forward');
            const rwAlarm = alarmsAtSamePos.find(a => a.direction === 'reverse');
        
            if (fwAlarm) groupedAlarms.push(fwAlarm);
            if (rwAlarm) groupedAlarms.push(rwAlarm);
            this.showTooltip(
              groupedAlarms,
             event,
              groupedAlarms.some(a => a.alarmType === 'Fibre Break')
            );
          }
        });
        
        
        this.sensors.forEach(sensor => {
          if (!sensor.isDisabled ) return;
      
          const distance = Math.sqrt(Math.pow(mouseX - sensor.x, 2) + Math.pow(mouseY - sensor.y, 2));
          if (distance < 25) {
            tooltipShown = true;
           this.sensoralarm=true;
           console.log(sensor)

            this.showTooltip(sensor,  event, false);
          }
        });
      
        if (!tooltipShown && this.tooltipElement) {
          this.clearTooltip();
        }
      }
      
      createTooltipElement() {
        this.tooltipElement = document.createElement('div');
        this.tooltipElement.className = 'tooltip';
        this.canvas.nativeElement.parentElement!.appendChild(this.tooltipElement); 
      }


showTooltip(alarm: any | any[],  event: MouseEvent, isFibreBreak: boolean) {
  this.clearTooltip();
  let tooltipContent = '';
  const alarmList = Array.isArray(alarm) ? alarm : [alarm]; 

  alarmList.forEach((a, index) => {
    const isLast = index === alarmList.length - 1;
    const isSensorAlarm = !!a.sensorData;

    if (isSensorAlarm) {
      //  Sensor alarm
      const alarmObj = a.sensorData?.alarm;
      let alarmType = '';
      let createdAt = '';
      let alarmValue: number | null = null;

      if (alarmObj && !alarmObj.temperature && !alarmObj.humidity) {
        alarmType = alarmObj.alarmType;
        createdAt = alarmObj.createdAt;
      }
      if (alarmObj?.temperature) {
        alarmType = alarmObj.temperature.alarmType;
        createdAt = alarmObj.temperature.createdAt;
        alarmValue = alarmObj.temperature.alarmValue;
      }
      if (alarmObj?.humidity) {
        alarmType = alarmObj.humidity.alarmType;
        createdAt = alarmObj.humidity.createdAt;
        alarmValue = alarmObj.humidity.alarmValue;
      }

      tooltipContent += `
        <div style="margin-bottom:6px; ${!isLast ? 'border-bottom:1px solid #ccc; padding-bottom:4px;' : ''}">
          <strong style="font-size: 14px; font-weight: 700;">Sensor Name:</strong> ${a.sensorData.name}<br>
          <strong style="font-size: 14px; font-weight: 700;">Alarm Type:</strong> ${alarmType}<br>
          <strong style="font-size: 14px; font-weight: 700;">Alarm Status:</strong> ${a.status}<br>
          ${createdAt ? `<strong style="font-size: 14px; font-weight: 700;">Date Time:</strong> ${new Date(createdAt).toLocaleString()}<br>` : ''}
          ${alarmValue !== null ? `<strong style="font-size: 14px; font-weight: 700;">Value:</strong> ${alarmValue}<br>` : ''}
        </div>
      `;
    } else {
      //  DTS/fibre alarms
      tooltipContent += `
        <div style="margin-bottom:6px; ${!isLast ? 'border-bottom:1px solid #ccc; padding-bottom:4px;' : ''}">
          <strong style="font-size: 14px; font-weight: 700;">DTS Name:</strong> ${a.dtsName}<br>
          <strong style="font-size: 14px; font-weight: 700;">Channel Name:</strong> ${a.channelName}<br>
          <strong style="font-size: 14px; font-weight: 700;">Alarm Type:</strong> ${a.alarmType}<br>
          <strong style="font-size: 14px; font-weight: 700;">Alarm Position:</strong> ${a.alarmPosition} m<br>
          <strong style="font-size: 14px; font-weight: 700;">Direction:</strong> ${a.direction?.charAt(0).toUpperCase() + a.direction?.slice(1)}<br>
          <strong style="font-size: 14px; font-weight: 700;">Date Time:</strong> ${new Date(a.dateTime).toLocaleString()}<br>
          ${!isFibreBreak ? `<strong style="font-size: 14px; font-weight: 700;">Alarm Value:</strong> ${a.alarmValue} °C<br>` : ''}
          ${a.zoneName ? `<strong style="font-size: 14px; font-weight: 700;">Zone Name:</strong> ${a.zoneName}<br>` : ''}
          ${a.subzoneName ? `<strong style="font-size: 14px; font-weight: 700;">SubZone Name:</strong> ${a.subzoneName}<br>` : ''}
        </div>
      `;
    }
  });

  if (!this.tooltipElement) {
    this.tooltipElement = document.createElement('div');
    this.tooltipElement.style.position = 'absolute';
    this.tooltipElement.style.backgroundColor = '#E8E9E8';
    this.tooltipElement.style.padding = '10px';
    this.tooltipElement.style.border = '2px solid #ccc';
    this.tooltipElement.style.borderRadius = '5px';
    this.tooltipElement.style.zIndex = '9999';
    this.tooltipElement.style.pointerEvents = 'none';
    document.body.appendChild(this.tooltipElement);
  }

  this.tooltipElement.innerHTML = tooltipContent;
  // this.tooltipElement.style.left = `${event.clientX + 12}px`;
// this.tooltipElement.style.top = `${event.clientY + 12}px`;
const tooltipWidth = this.tooltipElement.offsetWidth;
const tooltipHeight = this.tooltipElement.offsetHeight;

let left = event.clientX + 15;
let top = event.clientY + 15;

// Right edge
if (left + tooltipWidth > window.innerWidth) {
  left = window.innerWidth - tooltipWidth - 10;
}

// Left edge
if (left < 10) {
  left = 10;
}

// Bottom edge
if (top + tooltipHeight > window.innerHeight) {
  top = window.innerHeight - tooltipHeight - 10;
}

// Top edge
if (top < 10) {
  top = 10;
}

this.tooltipElement.style.left = `${left}px`;
this.tooltipElement.style.top = `${top}px`;
  this.tooltipElement.style.display = 'block';
}



    async getSocketData() {
      console.log("socketfn");
      
      this.socket = await this.socketService.socketConnect();
    
      this.socket.emit('alarmTriggered');
      this.socket.on('alarmTriggered', (data: any) => {
        console.log("Alarm Triggered:", data);
    
        this.popupStateService.clearPopups();
        this.fetchCoordinates();
      });

      this.socket.on('livePageDashboard', (data: any) => {
        console.log("Live Page Dashboard Data:", data);
      
      });
    }

async getLiveStream() {
  console.log("socket-livestream");

  if (!this.socket) {
    this.socket = await this.socketService.socketConnect();
  }
  if (!this.socket) {
    console.warn('Socket not available for live stream.');
    return;
  }

  // Always ask server for camera popup data when this method is called
  try {
    this.socket.emit('alarmCameraPopup');
  } catch (err) {
    console.warn('Failed to emit alarmCameraPopup', err);
  }

  if (!this.socket.__hasAlarmCameraPopupListener) {
    try { this.socket.off('alarmCameraPopup'); } catch (e) {  }

    this.socket.on('alarmCameraPopup', (data: any) => {
      console.log("alarmCameraPopup:", data);
      this.openCameraLive(data);
    });

    (this.socket as any).__hasAlarmCameraPopupListener = true;
  } else {
    console.log('alarmCameraPopup listener already attached.');
  }
}


    ngOnDestroy(){
      this.socket.emit('clearDashboardPage');
     }
  openPopup(i:any) {
     console.log(i)
         this.clearTooltip();
         
  if (
    i?.childPageId === 'Page is not connected with channel or zone'
  ) {
    alert('Child page is not configured and connected with channel or zone');
    return;
  }
      this.dialog.open(ZoneImageComponent, {
          // width: '65%',
          // height:'70%',
         width: '100vw',
  height: '100vh',
  maxWidth: '90vw',
  maxHeight: '90vh',
          data: { 
            alarmDetails:i

           },
           disableClose: true,
           panelClass: 'zone-fullscreen-dialog'
      }
    );
  }

  onClick(event: MouseEvent) {
    this.clearTooltip();
  
const rect = this.canvas.nativeElement.getBoundingClientRect();

const scaleX = this.canvas.nativeElement.width / rect.width;
const scaleY = this.canvas.nativeElement.height / rect.height;

const mouseX = (event.clientX - rect.left) * scaleX;
const mouseY = (event.clientY - rect.top) * scaleY;
    const clickedLabel = this.labels.find(label => {
      if (!label.parentId || !label._textBox) return false;
  
      const { x, y, width, height } = label._textBox;
      return (
        mouseX >= x &&
        mouseX <= x + width &&
        mouseY >= y &&
        mouseY <= y + height
      );
    });
  
    if (clickedLabel) {
      const parentNode = this.findNodeById(clickedLabel.parentId, this.TREE_DATA);
      if (parentNode) {
        this.expandToNode(parentNode);

        this.treeControl.expand(parentNode); 
        this.selectedNode = parentNode;
        this.onPageClick(parentNode);
      }
      return; 
    }
    const circleRadius = 5; 
  
    let alarmClicked = false;

  this.alarmPositions.some((alarm) => {
    const alarmPoint = alarm.alarmPoint;
    const distance = Math.sqrt(Math.pow(mouseX - alarmPoint.x, 2) + Math.pow(mouseY - alarmPoint.y, 2));
  
    if (distance <= circleRadius) {
      this.clearTooltip();
      alarmClicked = true; 
      this.openPopup(alarm); 
      return true; 
    }
  
    return false; 
  });
  
    if (!alarmClicked) {
      this.fibreBreakAlarmPosition.some((alarm) => {
        const alarmPoint = alarm.alarmPoint;
        const distance = Math.sqrt(Math.pow(mouseX - alarmPoint.x, 2) + Math.pow(mouseY - alarmPoint.y, 2));
      
        if (distance <= circleRadius) {
          this.clearTooltip();
          alarmClicked = true; 
          this.openPopup(alarm); 
          return true; 
        }
      
        return false; 
      });
    }
  
    if (!alarmClicked) {
      let foundLine = false;
      this.channelCoordinates.forEach((channel) => {
        if (foundLine) {
return; 
        }
        const channelPoints = channel.points;
        
  
        for (let i = 0; i < channelPoints.length - 1; i++) {
          const startPoint = channelPoints[i];
          const endPoint = channelPoints[i + 1];
  
          if (this.isPointNearLine(mouseX, mouseY, startPoint, endPoint, circleRadius)) {
            this.clearTooltip();

this.showLineTooltip(startPoint, endPoint, event);  
            // const payload = {
            //   lineId: channel.id, 
            //   x: mouseX,
            //   y: mouseY
            // };
            const canvasWidth = this.baseWidth;
const canvasHeight = this.baseHeight;

const normalizedX = mouseX / canvasWidth;
const normalizedY = mouseY / canvasHeight;

const payload = {
  lineId: channel.id,
  x: normalizedX,
  y: normalizedY
};
            console.log(payload);
  
            this.temperatureData(payload, (temperatureData) => {
              let temperatureContent = '';
            
              if (temperatureData && typeof temperatureData === 'string') {
                temperatureContent += `<strong style="font-size: 14px; font-weight: 700;">${temperatureData}</strong> <br>`;
              }
            
              if (temperatureData.maximumvalue !== null && temperatureData.maximumvalue !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Maximum Temperature:</strong> ${temperatureData.maximumvalue.toFixed(2)} °C<br>
                `;
              }
            
              if (temperatureData.MaxTempPosition !== null && temperatureData.MaxTempPosition !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Maximum Temperature Position:</strong> ${temperatureData.MaxTempPosition.toFixed(2)} m<br>
                `;
              }
              if (temperatureData.minimumvalue !== null && temperatureData.minimumvalue !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Minimum Temperature:</strong> ${temperatureData.minimumvalue.toFixed(2)} °C<br>
                `;
              }
            
              if (temperatureData.minimumPosition !== null && temperatureData.minimumPosition !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Minimum Temperature Position:</strong> ${temperatureData.minimumPosition.toFixed(2)} m<br>
                `;
              }
            
              if (temperatureData.temperatureratevalue !== null && temperatureData.temperatureratevalue !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Rate of Rise:</strong> ${temperatureData.temperatureratevalue.toFixed(2)} °C<br>
                `;
              }
            
              if (temperatureData.AverageValue !== null && temperatureData.AverageValue !== undefined) {
                temperatureContent += `
                  <strong style="font-size: 14px; font-weight: 700;">Average Temperature:</strong> ${temperatureData.AverageValue.toFixed(2)} °C<br>
                `;
              }
            
              if (this.tooltipElement && temperatureContent !== '') {
                this.tooltipElement.innerHTML += temperatureContent;
              }
            });
            foundLine = true; //  prevent further matches
            break;            }
        }
      });
    }
  }
  findNodeById(id: number, nodes: any[]): any | null {
    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = this.findNodeById(id, node.children);
        if (found) return found;
      }
    }
    return null;
  }
  expandToNode(node: any) {
    const path: any[] = [];
    let current = node;
  
    while (current) {
      path.unshift(current);
      current = this.findParentNode(current.id, this.TREE_DATA);
    }
  
    path.forEach(n => this.treeControl.expand(n));
  }
  
  findParentNode(childId: number, nodes: any[]): any | null {
    for (const node of nodes) {
      if (node.children && node.children.some((c:any) => c.id === childId)) {
        return node;
      }
      if (node.children) {
        const found = this.findParentNode(childId, node.children);
        if (found) return found;
      }
    }
    return null;
  }
  
  
  isPointNearLine(px: number, py: number, startPoint: any, endPoint: any, threshold: number): boolean {
    const x1 = startPoint.x;
    const y1 = startPoint.y;
    const x2 = endPoint.x;
    const y2 = endPoint.y;
  
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;
  
    const dot = A * C + B * D;
    const len_sq = C * C + D * D;
    const param = len_sq !== 0 ? dot / len_sq : -1;
  
    let xx, yy;
  
    if (param < 0) {
      xx = x1;
      yy = y1;
    } else if (param > 1) {
      xx = x2;
      yy = y2;
    } else {
      xx = x1 + param * C;
      yy = y1 + param * D;
    }
  
    const dx = px - xx;
    const dy = py - yy;
    const distance = Math.sqrt(dx * dx + dy * dy);
  
    return distance <= threshold;
  }
  
  showLineTooltip(startPoint: any, endPoint: any, event: MouseEvent) {
    this.clearTooltip();
  
    const tooltipContent = ` `;
  
    if (!this.tooltipElement) {
      this.tooltipElement = document.createElement('div');
      this.tooltipElement.style.position = 'absolute';
      this.tooltipElement.style.backgroundColor = '#E8E9E8';
      this.tooltipElement.style.padding = '10px';
      this.tooltipElement.style.border = '2px solid #ccc';
      this.tooltipElement.style.borderRadius = '5px';
      this.tooltipElement.style.zIndex = '9999';
      this.tooltipElement.style.pointerEvents = 'none';
      document.body.appendChild(this.tooltipElement);
    }
  
    this.tooltipElement.innerHTML = tooltipContent;
   this.tooltipElement.style.left = `${event.clientX + 10}px`;
this.tooltipElement.style.top = `${event.clientY + 10}px`;
    this.tooltipElement.style.display = 'block';
  }
  
  clearTooltip() {
   if (this.tooltipElement) {
    if (this.tooltipElement.parentElement) {
      this.tooltipElement.parentElement.removeChild(this.tooltipElement);
    }
    this.tooltipElement = null;
  }
  }
  
  temperatureData(payload: any, callback: (temperatureData: any) => void) {
    this.dashboardservice.getTemperatureData(payload).subscribe((response: any) => {
      console.log(response);
      callback(response.data); 
    }, error => {
      console.error('Error fetching temperature data:', error);
    });
  }
  
  isFullScreen = false;

  toggleCanvasSize() {
    const canvasContainer = document.querySelector('.tree') as HTMLElement;
  
    if (this.isFullScreen) {
      canvasContainer.classList.remove('fullscreen-canvas');
      this.scaleFactor = 1; 
      const canvas = this.canvas.nativeElement;
      const parentContainer = canvas.parentElement;
    
      canvas.width = this.baseWidth;
      canvas.height = this.baseHeight;
    
    } else {
      canvasContainer.classList.add('fullscreen-canvas');
      // this.fitCanvasToScreen(); 
    }
  
    this.isFullScreen = !this.isFullScreen;
    this.applyZoom();
  }
  fitCanvasToScreen() {
    const canvasEl = this.canvas.nativeElement;
    const img = this.image.nativeElement;
  
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    const screenAspectRatio = screenWidth / screenHeight;    
    const imgAspectRatio = img.naturalWidth / img.naturalHeight;
  
    if (screenAspectRatio > imgAspectRatio) {
      canvasEl.width = screenHeight * imgAspectRatio;
      canvasEl.height = screenHeight;
    } else {
      canvasEl.width = screenWidth;
      canvasEl.height = screenWidth / imgAspectRatio;
    }
  
    this.scaleFactor = canvasEl.width / img.naturalWidth; 
  }

  private zoomStep: number = 0.1;
  
  zoomIn() {
    this.scaleFactor += this.zoomStep;
    this.applyZoom();
  }
  
  zoomOut() {
    if (this.scaleFactor > this.zoomStep) {
      this.scaleFactor -= this.zoomStep;
      this.applyZoom();
    }
  }
  
  
  applyZoom() {
    const canvasEl = this.canvas.nativeElement;
    const parentContainer = canvasEl.parentElement;
  
    if (!canvasEl || !parentContainer) return;
  
    canvasEl.style.transform = `scale(${this.scaleFactor})`;
    canvasEl.style.transformOrigin = 'top left';
  
    parentContainer.style.overflow = 'auto';
  
    this.redrawCanvasElements();
  }
  
  redrawCanvasElements() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.ctx.clearRect(0, 0, this.canvas.nativeElement.width, this.canvas.nativeElement.height);
    const img = this.image.nativeElement;
    ctx.drawImage(img, 0, 0, this.baseWidth, this.baseHeight);
    this.drawChannelLines();
    this.drawAlarmPoints();
    this.drawSensors();
    this.drawLabels();
  }
  
  isCollapsed = false;

toggleTree() {
  this.isCollapsed = !this.isCollapsed;
  
}
private normalizeXY(x: number, y: number, width: number, height: number) {
  if (x <= 1 && y <= 1) {
    return { x, y }; // already normalized
  }

  return {
    x: x / width,
    y: y / height
  };
}
}
