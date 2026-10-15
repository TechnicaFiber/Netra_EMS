import { Component, ElementRef, EventEmitter, Inject, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { FloormappingService } from 'src/app/Service/floormapping.service';
import { PopupstateService } from 'src/app/Service/popupstate.service';
import { SocketService } from 'src/app/Service/socket.service';
import { environment } from 'src/environment/environment';

@Component({
  selector: 'app-zone-image',
  templateUrl: './zone-image.component.html',
  styleUrls: ['./zone-image.component.scss']
})
export class ZoneImageComponent implements OnInit,OnDestroy{
  @Output() openDtsDetails: EventEmitter<void> = new EventEmitter<void>();
  @Output() individualAlarmDataChange: EventEmitter<any> = new EventEmitter<any>();
  @ViewChild('canvasElement', { static: true })
  canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('imageElement', { static: true })
  image!: ElementRef<HTMLImageElement>;
  private ctx!: CanvasRenderingContext2D;
  private tooltipElement: HTMLDivElement | null = null;
  showDtsDetails:boolean=false;
  private baseWidth: number = 0; 
  private baseHeight: number = 0; 
  individualAlarmData: any;
  imageUrl: any;
  selectedFileName:any
  selectedFiles:any
  deviceId: any;
  dtsName: any;
  channelId: any;
  channelName: any;
  zoneCoordinates: any[] = [];
  alarmPositions:any[]=[];
  fibreBreakAlarmPosition:any[]=[];
  socket:any
  selectedDTSImageUrl: any;
  imagesUrl: any;
  backgroundColor: any;
  constructor(private floorService: FloormappingService, private readonly dtsService:DtsManagementService,
   private dashboardservice:DashboardService,
    private readonly dialog:MatDialog,
  private readonly socketService:SocketService,
  public dialogRef: MatDialogRef<ZoneImageComponent>,
  private popupStateService: PopupstateService,
  @Inject(MAT_DIALOG_DATA) public data: any) {
    
    }

  ngOnInit(): void {
    console.log(this.data.alarmDetails);
    this.fetchCoordinates();
    this.getSocketData();
    setInterval(() => {
      this.draw();
    }, 100);
  }
  ngAfterViewInit() {
    this.ctx = this.canvas.nativeElement.getContext('2d')!;
    this.canvas.nativeElement.addEventListener('mousemove', this.onMouseMove.bind(this));
    this.canvas.nativeElement.addEventListener('click', this.onClick.bind(this));
    this.image.nativeElement.onload = () => {
      this.draw();
    };
  }
      fetchCoordinates(): void {
    
        let payload ={
          id: this.data.alarmDetails.childPageId

        }
        this.popupStateService.clearPopups();
       

        this.dashboardservice.getChannelCoordinates(payload).subscribe({
          next: (response: any) => {
            console.log(response)
            const specificPage = response.data.page;
            const data = response.data;
            this.imagesUrl=response.data.page.imageUrl
            this.selectedDTSImageUrl = environment.imageUrl+this.imagesUrl;
            this.backgroundColor = specificPage.backgroundColor || '#ffffff';

             console.log(this.selectedDTSImageUrl)
                         const canvasWidth = specificPage.width || 1050;
const canvasHeight = specificPage.height || 400;
           
    
//       response.data.page.lines.forEach((line: any) => {

//   if (line.forwardPoints?.length > 0) {
//     const scaledForward = line.forwardPoints.map((p: any) => ({
//       ...p,
//       x: p.x * canvasWidth,
//       y: p.y * canvasHeight
//     }));

//     this.zoneCoordinates.push({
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

//     this.zoneCoordinates.push({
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

    this.zoneCoordinates.push({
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

    this.zoneCoordinates.push({
      points: scaledReverse,
      id: line.id,
      channelId: line.reverseChannelId,
      direction: 'reverse',
      fiberColour: line.fiberColour || '#014fa2',
      fiberThickness: line.fiberThickness || 3
    });
  }

});
response.data.data.forEach((alarmGroup: any) => {
              // Forward alarms
              if (Array.isArray(alarmGroup.forwardAlarms) && alarmGroup.forwardAlarms.length > 0) {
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
});
              }
            
              // Reverse alarms
              if (Array.isArray(alarmGroup.reverseAlarms) && alarmGroup.reverseAlarms.length > 0) {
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
});
              }
            });
            
            console.log('Coordinates fetched:', this.zoneCoordinates);
            console.log("alarmpoints: " ,this.alarmPositions)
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
      
        if (this.selectedDTSImageUrl && img.complete && img.naturalWidth !== 0) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        } else {
          ctx.fillStyle = this.backgroundColor;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      
        this.drawChannelLines();
        this.drawAlarmPoints();
      }
      
 
  drawChannelLines() {
  if (!this.zoneCoordinates || this.zoneCoordinates.length === 0) return;

  this.zoneCoordinates.forEach(channel => {
    const channelPoints = channel.points || [];
    if (channelPoints.length === 0) return;

    this.ctx.beginPath();
    this.ctx.moveTo(channelPoints[0].x, channelPoints[0].y);

    for (let i = 1; i < channelPoints.length; i++) {
      const p = channelPoints[i];
      this.ctx.lineTo(p.x, p.y);
    }

    this.ctx.strokeStyle = channel.fiberColour || '#014fa2';
    this.ctx.lineWidth = (channel.fiberThickness || 3);
    this.ctx.stroke();

    // draw points
    channelPoints.forEach((point: { x: number; y: number }) => {
      this.ctx.fillStyle = channel.fiberColour || '#014fa2';
      this.ctx.beginPath();
      this.ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
      this.ctx.fill();
    });
  });
}

  drawAlarmPoints() {
  const flashInterval = 1000;
  const currentTime = Date.now();
if (this.alarmPositions && this.alarmPositions.length > 0) {
  this.alarmPositions.forEach((alarm) => {
    if (alarm.isDisabled) return;

    const alarmPoint = alarm.alarmPoint;
    if (!alarmPoint) return;

    const phase = (currentTime % flashInterval) < (flashInterval / 2);

    if (alarm.alarmType === 'Fibre Break') {

      const crossSize = 12;

      this.ctx.strokeStyle = phase ? 'red' : '#df2e2e';
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.arc(alarmPoint.x, alarmPoint.y, 9, 0, Math.PI * 2);
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.moveTo(
        alarmPoint.x - crossSize / 2,
        alarmPoint.y - crossSize / 2
      );
      this.ctx.lineTo(
        alarmPoint.x + crossSize / 2,
        alarmPoint.y + crossSize / 2
      );

      this.ctx.moveTo(
        alarmPoint.x + crossSize / 2,
        alarmPoint.y - crossSize / 2
      );
      this.ctx.lineTo(
        alarmPoint.x - crossSize / 2,
        alarmPoint.y + crossSize / 2
      );

      this.ctx.stroke();

    } else {

      this.ctx.strokeStyle = phase ? 'red' : '#df2e2e';
      this.ctx.lineWidth = 3;

      this.ctx.beginPath();
      this.ctx.arc(alarmPoint.x, alarmPoint.y, 9, 0, Math.PI * 2);
      this.ctx.stroke();

      this.ctx.fillStyle = phase ? 'red' : '#df2e2e';
      this.ctx.beginPath();
      this.ctx.arc(alarmPoint.x, alarmPoint.y, 5, 0, Math.PI * 2);
      this.ctx.fill();
    }
  });
}
}

    ngOnDestroy() {
      this.popupStateService.clearPopups();
      this.socket.emit('clearDashboardPage');

    }
  
      onMouseMove(event: MouseEvent) {
  const mouseX = event.offsetX;
  const mouseY = event.offsetY;

  const matches: any[] = [];

  const check = (arr: any[], isFibreBreak = false) => {
    arr.forEach(a => {
      const p = a.alarmPoint;
      if (!p) return;

      const dist = Math.hypot(mouseX - p.x, mouseY - p.y);
      if (dist <= 7 && !a.isDisabled) {
        matches.push({ ...a, __isFibreBreak: isFibreBreak });
      }
    });
  };

  check(this.alarmPositions, false);
  check(this.fibreBreakAlarmPosition, true);

  if (matches.length > 0) {
    // show all alarms in one tooltip
    const isFibreBreak = matches.some(m => m.__isFibreBreak);
    this.showTooltip(matches, mouseX, mouseY, isFibreBreak);
  } else {
    // hide immediately when not hovering an alarm
    this.clearTooltip();
  }
}

      createTooltipElement() {
        this.tooltipElement = document.createElement('div');
        this.tooltipElement.className = 'tooltip';
        this.canvas.nativeElement.parentElement!.appendChild(this.tooltipElement); 
      }

    showTooltip(alarm: any | any[], mouseX: number, mouseY: number, isFibreBreak: boolean) {
  this.clearTooltip();

  const alarmList = Array.isArray(alarm) ? alarm : [alarm]; 
  let tooltipContent = '';

  const capitalize = (s: any) => {
    if (!s && s !== 0) return 'N/A';
    const str = String(s);
    return str.charAt(0).toUpperCase() + str.slice(1);
  };

  alarmList.forEach((a, index) => {
    const isLast = index === alarmList.length - 1;
    tooltipContent += `
        <div style="margin-bottom:6px; ${!isLast ? 'border-bottom:1px solid #ccc; padding-bottom:4px;' : ''}">
        <strong style="font-size: 14px; font-weight: 700;">DTS Name:</strong> ${a.dtsName ?? 'N/A'}<br>
        <strong style="font-size: 14px; font-weight: 700;">Channel Name:</strong> ${a.channelName ?? 'N/A'}<br>
        <strong style="font-size: 14px; font-weight: 700;">Alarm Type:</strong> ${a.alarmType ?? 'N/A'}<br>
        <strong style="font-size: 14px; font-weight: 700;">Alarm Position:</strong> ${a.alarmPosition ?? 'N/A'} m<br>
        <strong style="font-size: 14px; font-weight: 700;">Direction:</strong> ${capitalize(a.direction)}<br>
        <strong style="font-size: 14px; font-weight: 700;">Date Time:</strong> ${a.dateTime ? new Date(a.dateTime).toLocaleString() : 'N/A'}<br>
        ${!isFibreBreak ? `<strong style="font-size: 14px; font-weight: 700;">Alarm Value:</strong> ${a.alarmValue != null ? a.alarmValue + ' °C' : 'N/A'}<br>` : ''}
        ${a.zoneName ? `<strong style="font-size: 14px; font-weight: 700;">Zone Name:</strong> ${a.zoneName}<br>` : ''}
        ${a.subzoneName ? `<strong style="font-size: 14px; font-weight: 700;">SubZone Name:</strong> ${a.subzoneName}<br>` : ''}
      </div>
    `;
  });

  if (!this.tooltipElement) {
    this.tooltipElement = document.createElement('div');
    this.tooltipElement.style.position = 'absolute';
    this.tooltipElement.style.backgroundColor = '#E8E9E8';
    this.tooltipElement.style.padding = '5px';
    this.tooltipElement.style.border = '2px solid #ccc';
    this.tooltipElement.style.borderRadius = '5px';
    this.tooltipElement.style.zIndex = '9999';
    this.tooltipElement.style.pointerEvents = 'none';
    this.canvas.nativeElement.parentElement!.appendChild(this.tooltipElement);
  }

  this.tooltipElement.innerHTML = tooltipContent;


const canvasRect = this.canvas.nativeElement.getBoundingClientRect();

const tooltipWidth = this.tooltipElement.offsetWidth;
const tooltipHeight = this.tooltipElement.offsetHeight;

let left = canvasRect.left + mouseX + 20;
let top = canvasRect.top + mouseY + 20;

// Right edge
if (left + tooltipWidth > window.innerWidth) {
  left = canvasRect.left + mouseX - tooltipWidth - 20;
}

// Left edge
if (left < 10) {
  left = 10;
}

// Bottom edge
if (top + tooltipHeight > window.innerHeight) {
  top = canvasRect.top + mouseY - tooltipHeight - 20;
}

// Top edge
if (top < 10) {
  top = 10;
}

this.tooltipElement.style.position = 'fixed';
this.tooltipElement.style.left = `${left}px`;
this.tooltipElement.style.top = `${top}px`;
  this.tooltipElement.style.display = 'block';
}

    clearTooltip() {
        if (this.tooltipElement && this.tooltipElement.parentNode) {
            this.tooltipElement.parentNode.removeChild(this.tooltipElement);
            this.tooltipElement = null;
        }
    }
    onClick(event: MouseEvent) {
      this.clearTooltip() 

      const mouseX = event.offsetX;
      const mouseY = event.offsetY;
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

        this.zoneCoordinates.forEach((channel) => {
           if (foundLine) {
return; 
        }
          const channelPoints = channel.points;
  
          for (let i = 0; i < channelPoints.length - 1; i++) {
            const startPoint = channelPoints[i];
            const endPoint = channelPoints[i + 1];
    
            if (this.isPointNearLine(mouseX, mouseY, startPoint, endPoint, circleRadius)) {
              this.showLineTooltip(startPoint, endPoint, event);
                const canvasWidth = this.baseWidth;
const canvasHeight = this.baseHeight;

const normalizedX = mouseX / canvasWidth;
const normalizedY = mouseY / canvasHeight;
              const payload = {
                lineId: channel.id, 
                x: normalizedX,
  y: normalizedY
              };
              console.log(payload)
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
            break;
            }
          }
        });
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
    console.log("tooltip")
    this.clearTooltip();
  
    const tooltipContent = ` `;
  
    if (!this.tooltipElement) {
      this.tooltipElement = document.createElement('div');
      // this.tooltipElement.style.position = 'absolute';
      this.tooltipElement.style.backgroundColor = '#E8E9E8';
      this.tooltipElement.style.padding = '10px';
      this.tooltipElement.style.border = '2px solid #ccc';
      this.tooltipElement.style.borderRadius = '5px';
      // this.tooltipElement.style.zIndex = '9999';
      // this.tooltipElement.style.pointerEvents = 'none';
const overlayContainer = document.querySelector('.cdk-overlay-container');
(overlayContainer || document.body).appendChild(this.tooltipElement);
    }
  
   this.tooltipElement.style.position = 'fixed';
this.tooltipElement.style.zIndex = '100000';
this.tooltipElement.style.pointerEvents = 'none';

this.tooltipElement.style.left = `${event.clientX + 10}px`;
this.tooltipElement.style.top = `${event.clientY + 10}px`;
  }
  openPopup(i:any) {
     console.log(i)
       if (
    i?.childPageId === 'Page is not connected with channel or zone'
  ) {
    alert('Child page is not configured and connected with channel or zone');
    return;
  }
      this.dialog.open(ZoneImageComponent, {
                  width: '100vw',
  height: '100vh',
  maxWidth: '90vw',
  maxHeight: '90vh',
          data: { 
            alarmDetails:i

           },
           disableClose: true
      }
    );
  }
    
  async getSocketData() {
    console.log("socketfn");
    
    this.socket = await this.socketService.socketConnect();
  
    this.socket.emit('alarmTriggered');
    this.socket.on('alarmTriggered', (data: any) => {
      console.log("Alarm Triggered:", data);
  
      this.popupStateService.clearPopups();
    });

    this.socket.on('livePageDashboard', (data: any) => {
      console.log("Live Page Dashboard Data:", data);
      this.popupStateService.clearPopups();
    });
  }
  

 
  onClose(): void {
    console.log("dialogclose")
    this.dialog.closeAll(); 
  }
  private normalizeXY(x: number, y: number, width: number, height: number) {
  if (x <= 1 && y <= 1) {
    return { x, y }; // new data
  }
  return {
    x: x / width,
    y: y / height
  };
}
}
