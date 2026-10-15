import { Component, ElementRef, Input, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { FloormappingService } from 'src/app/Service/floormapping.service';
import { SocketService } from 'src/app/Service/socket.service';
import { environment } from 'src/environment/environment';

export enum SensorIcon {
  Smoke = '../../../assets/DTS Smoke.svg',
  Humidity = '../../../assets/DTS Humidity.svg',
  Camera = '../../../assets/DTS Camera.svg'
}
@Component({
  selector: 'app-room-layout',
  templateUrl: './room-layout.component.html',
  styleUrls: ['./room-layout.component.scss']
})

export class RoomLayoutComponent implements OnInit{
  @ViewChild('canvasElement', { static: true })
  canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('canvasElement', { static: true }) canvasElement!: ElementRef<HTMLCanvasElement>;

  @ViewChild('imageElement', { static: true }) image!: ElementRef<HTMLImageElement>;
  private ctx!: CanvasRenderingContext2D;
  private baseWidth: number = 0; 
  private baseHeight: number = 0; 
  selectedDTSImageUrl: any;
  selectedPageId: any;
  selectedImageUrl: string | null = null;
  channelCoordinates: any[] = [];
  alarmPositions:any[]=[];
  fibreBreakAlarmPosition:any[]=[]
  sensors:any[] = [];
  @Input() roomData: any;
  backgroundColor: any;
  private scaleFactor: number = 1;
  constructor(private floorService: FloormappingService, 
    private dashboardservice:DashboardService,
     private readonly dialog:MatDialog,
   private readonly socketService:SocketService,
   public elementRef: ElementRef,
 ) {}
     ngOnInit(){
      console.log(this.roomData.roomId.pageId)
      this.fetchCoordinates()
     }
     ngAfterViewInit() {
      this.ctx = this.canvas.nativeElement.getContext('2d')!;
     
      this.image.nativeElement.onload = () => {
        this.draw();
      };
    }
  fetchCoordinates(): void {
    const payload = {
      id: this.roomData.roomId.pageId
    };

    this.dashboardservice.getChannelCoordinates(payload).subscribe({
      next: (response: any) => {
        console.log(response);
        const specificPage = response.data.page;

        this.selectedImageUrl = environment.imageUrl + response.data.page.imageUrl
        this.backgroundColor = specificPage.backgroundColor || '#ffffff';

console.log(this.selectedImageUrl)
        this.channelCoordinates = [];
        this.alarmPositions = [];
        this.fibreBreakAlarmPosition=[]
        this.sensors = [];
         const canvasWidth = specificPage.width || 1050;
const canvasHeight = specificPage.height || 400;
  //       response.data.page.lines.forEach((line: any) => {
  //         // Forward points (if any)
  //         if (line.forwardPoints && line.forwardPoints.length > 0) {
  //           this.channelCoordinates.push({
  //             points: line.forwardPoints,
  //             id: line.id,
  //             channelId: line.forwardChannelId,   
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
  //             channelId: line.reverseChannelId,   
  //             direction: 'reverse',
  //             fiberColour: line.fiberColour || '#014fa2',
  //             fiberThickness: line.fiberThickness || 3
  //           });
  //         }
  //       });
            response.data.page.lines.forEach((line: any) => {

  if (line.forwardPoints?.length > 0) {
    const scaledForward = line.forwardPoints.map((p: any) => ({
      ...p,
      x: p.x * canvasWidth,
      y: p.y * canvasHeight
    }));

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
    const scaledReverse = line.reversePoints.map((p: any) => ({
      ...p,
      x: p.x * canvasWidth,
      y: p.y * canvasHeight
    }));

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

        let alarmIndex = 0;
        // response.data.data.forEach((alarmGroup: any) => {

        //   if (alarmGroup.alarmPositions && alarmGroup.alarmPositions.length > 0) {
        //     alarmGroup.alarmPositions.forEach((alarm: any) => {
        //       this.alarmPositions.push(alarm);
        //     });
        //   }
         
        
        //   if (alarmGroup.fibreBreakAlarmPosition && alarmGroup.fibreBreakAlarmPosition.length > 0) {
        //     alarmGroup.fibreBreakAlarmPosition.forEach((alarm: any) => {
        //       this.fibreBreakAlarmPosition.push(alarm);
        //     });
        //   }
        
        // });
                 response.data.data.forEach((alarmGroup: any) => {
              // Forward alarms
              if (Array.isArray(alarmGroup.forwardAlarms) && alarmGroup.forwardAlarms.length > 0) {
                alarmGroup.forwardAlarms.forEach((alarm: any) => {
                  this.alarmPositions.push({
                    ...alarm,
                     alarmPoint: {
    ...alarm.alarmPoint,
    x: alarm.alarmPoint.x * canvasWidth,
    y: alarm.alarmPoint.y * canvasHeight
  },
                    direction: 'forward'
                  });
                                 
                });
              }
            
              // Reverse alarms
              if (Array.isArray(alarmGroup.reverseAlarms) && alarmGroup.reverseAlarms.length > 0) {
                alarmGroup.reverseAlarms.forEach((alarm: any) => {
                  this.alarmPositions.push({
                    ...alarm,
                     alarmPoint: {
    ...alarm.alarmPoint,
    x: alarm.alarmPoint.x * canvasWidth,
    y: alarm.alarmPoint.y * canvasHeight
  },
                    direction: 'reverse'
                  });
                                 

                });
              }
            });
     
        // response.data.data.forEach((alarmGroup: any) => {
        //   // Forward alarms
        //   if (Array.isArray(alarmGroup.forwardAlarms) && alarmGroup.forwardAlarms.length > 0) {
        //     alarmGroup.forwardAlarms.forEach((alarm: any) => {
        //       this.alarmPositions.push({
        //         ...alarm,
        //         direction: 'forward'
        //       });
        //     });
        //   }
        
        //   // Reverse alarms
        //   if (Array.isArray(alarmGroup.reverseAlarms) && alarmGroup.reverseAlarms.length > 0) {
        //     alarmGroup.reverseAlarms.forEach((alarm: any) => {
        //       this.alarmPositions.push({
        //         ...alarm,
        //         direction: 'reverse'
        //       });
                            
        //     });
        //   }
        // });

        response.data.page.sensors.forEach((sensor: any) => {
          this.sensors.push({
            x: sensor.x*canvasWidth,
            y: sensor.y*canvasHeight,
            type:sensor.type,
            status: sensor.associatedSensor ? sensor.associatedSensor.status : 'Unknown',    
                        sensorData:sensor.associatedSensor
        });
      });
      this.baseWidth = specificPage.width ||1050;
      this.baseHeight = specificPage.height||400;
      const canvas = this.canvas.nativeElement;
  canvas.width = specificPage.width ||1050;
  canvas.height = specificPage.height||400;
  console.log(canvas.height,canvas.width)
  canvas.style.transform = 'scale(1)';
  canvas.style.transformOrigin = 'top left';

  this.ctx.setTransform(1, 0, 0, 1, 0, 0);
  this.ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.draw(); 
        this.draw(); 
      },

      error: (error: any) => {
        const img = this.image.nativeElement;
        this.ctx.drawImage(
          img,
          0,
          0,
          this.canvas.nativeElement.width,
          this.canvas.nativeElement.height
        );
        console.error('Error fetching zones:', error);
      },
    });
  }



  draw() {
    const canvas = this.canvas.nativeElement;
    const ctx = this.ctx;
  
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  
    const img = this.image.nativeElement;
  
    if (this.selectedImageUrl && img.complete && img.naturalWidth !== 0) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    } else {
      ctx.fillStyle = this.backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  
    this.drawChannelLines();
    this.drawAlarmPoints();
    this.drawSensors();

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
  console.log(this.alarmPositions)

        const alarmPoint = alarm.alarmPoint;
  
        // Blink effect
        const activePhase = currentTime % flashInterval < flashInterval / 2;
  
        if (alarm.alarmType === 'Fibre Break') {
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
  
   
  }

drawSensors() {
  if (this.sensors.length > 0) {
 console.log(this.sensors)

    this.sensors.forEach(sensor => {
      const iconKey = sensor.type.charAt(0).toUpperCase() + sensor.type.slice(1) as keyof typeof SensorIcon;
      const iconSrc = SensorIcon[iconKey];

      fetch(iconSrc)
        .then(response => response.text())
        .then(svgText => {
          let color = 'grey';
          if (sensor.status === 'Alarm' || sensor.status === 'Fire') {
            color = 'red';
          } else if (sensor.status === 'Connection Failure') {
            color = 'grey';
          }
          else if (sensor.status === 'Available' || sensor.status ==='Normal') {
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
            this.ctx.drawImage(img, sensor.x , sensor.y , 30, 30);
          };
        })
        .catch(err => console.warn(`Failed to load or modify sensor icon: ${iconSrc}`, err));
    });
  }
}
}
