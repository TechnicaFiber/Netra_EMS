import { Component, ElementRef, HostListener, Input, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatDrawer } from '@angular/material/sidenav';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { FloormappingService } from 'src/app/Service/floormapping.service';
import { SharedService } from 'src/app/Service/shared.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { environment } from 'src/environment/environment';
import { InoutComponent } from '../inout/inout.component';
import { AddImageComponent } from '../add-image/add-image.component';
import { NestedTreeControl } from '@angular/cdk/tree';
import { MatTreeNestedDataSource } from '@angular/material/tree';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { LineNameInputComponentComponent } from '../line-name-input-component/line-name-input-component.component';
import { ConnectionMappingComponent } from '../connection-mapping/connection-mapping.component';
import { PointDetailsComponent } from '../point-details/point-details.component';
import { SensorNamesComponent } from '../sensor-names/sensor-names.component';
import { StaticLabelComponent } from '../static-label/static-label.component';
import * as Papa from 'papaparse';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { SocketService } from 'src/app/Service/socket.service';

export interface DTS{
  port :string;
  createdAt:string;
  id: any;
  dtsName: string;
  channelCount: number;
  totalZoneCount: number;
  status: string;
  imageUrl: string | null;
  connectionType: string;
  ipAddress: string;
  slaveId: number | null;
  com: string | null;
  width:string
}
export interface Channel{
  channelName:any
  channelLength:number
}


interface FoodNode {
  name: string;
  children?: FoodNode[];
}
interface Label {
  parentId: any;
  id: any;
  name: string;
  width: number;
  height: number;
  top: number;
  left: number;
  fontsize: number;
  colour: string;
  pageId: any;
  _editBox?: { x: number; y: number; width: number; height: number };
  _deleteBox?: { x: number; y: number; width: number; height: number };
  _textBox?: { x: number; y: number; width: number; height: number };
  _resizeBox?: { x: number; y: number; width: number; height: number };
  _backgroundBox?: { x: number; y: number; width: number; height: number };
}


@Component({
  selector: 'app-fiberpath-drawing',
  templateUrl: './fiberpath-drawing.component.html',
  styleUrls: ['./fiberpath-drawing.component.scss']
})
export class FiberpathDrawingComponent implements OnInit {
currentTab: string = 'DTS Management/Channel Path';
pagename:string="Channel FiberPath"

@ViewChild('imageElement', { static: true })
image!: ElementRef<HTMLImageElement>;
@ViewChild('canvasElement', { static: true }) canvasElement!: ElementRef<HTMLCanvasElement>;
private ctx!: CanvasRenderingContext2D;
  private backgroundImage: HTMLImageElement = new Image();

  drawer!: MatDrawer;
  deviceId: any;
  dtsName: any;
  channelId: any;
  channelName: any;
  channelLength:any
  zoneId: any;
  zoneName: any;
  DTSlist :DTS[]=[];
  Channelist: Channel[]=[]
  isLoading: boolean = true;
  hasData: boolean =false;
  roleId: any;
  imageUrl: any;
  selectedFileName: any;
  uploadProgress: any;
  selectedFiles:any
  points: { x: number, y: number, in?: any, out?: any,id?:any,name?:any,fiberThickness?:any,fiberColour?:any,
    direction?: "forward" | "reverse"; 
  }[] = [];
 lines: { start: { x: number, y: number ,in?: any, out?: any}, end: { x: number, y: number ,in?: any, out?: any} }[] = [];
 newPoints: { x: number, y: number, in?: any, out?: any, forwardIn?:any, forwardOut?:any,reverseIn?:any,reverseOut?:any }[] = [];
 linePoints: { x: number, y: number, forwardIn?:any, forwardOut?:any,reverseIn?:any,reverseOut?:any,name?:any }[] = [];
 lineCoordinates: {
  id?: any;
  name: string;
  points: any;
  forwardPoints: any[];
  reversePoints: any[];
  fromDatabase?: any;
  fiberThickness?:any;
  fiberColour?:any
}[] = [];
sensors: { x: number, y: number, type: string,name?:string ,id?: number}[] = [];
  private imagesOnCanvas: {
    img: HTMLImageElement;
    x: number;
    y: number;
    width: number;
    height: number;
    type: string;
    id?:number;
    name?:string
  }[] = [];
  private readonly pageDataMap: Map<number, {
    lines: any[];
    sensors: any[];
    labels: any[];
    canvas:any;
  }> = new Map();
   private readonly pageDataMap1: Map<number, {
    lines: any[];
    sensors: any[];
    labels: any[];
    canvas:any;
  }> = new Map();
    images = [
      
  
    {
      src: '../../../assets/DTS Camera.svg',
      width: 35,
      height: 35,
      type: 'camera',
      name:'Camera'
    },
    {
      src: '../../../assets/DTS Smoke.svg',
      width: 35,
      height: 35,
      type: 'smoke',
      name:'Smoke Sensor'

    },
    {
      src: '../../../assets/DTS Humidity.svg',
      width: 35,
      height: 35,
      type: 'humidity',
      name:'Humidity Sensor'

    },
  ];
  selectionStartX: number = 0;
  selectionStartY: number = 0;
  selectionWidth: number = 0;
  selectionHeight: number = 0;
  isSelecting: boolean = false; 
  selectedImageData: ImageData | null = null; 
  private readonly clipboard: any = null;
  labels: Label[] = [];
selectedColor: string = '#014fa2'; 
selectedThickness: number = 3; 
selectedImageUrl: string | null = null;
  width:any
  private draggingLabelId: number | null = null;
  private labelOffsetX: number = 0;
  private labelOffsetY: number = 0;
  private suppressClick = false;

  private isDragging = false;
  private dragImageIndex: number | null = null;
  private draggingImage: HTMLImageElement | null = null;
  private draggingImageType!: string;
  private isLineDragging = false;
  private dragLineIndex: number | null = null;
  private offsetX: number = 0;
  private offsetY: number = 0;
  private readonly baseWidth: number = 1500;  
  private readonly baseHeight: number = 650; 
  private backgroundColour:string = '#ffffff';
  private readonly pointDataMap = new Map<string, any>();
  private isResizingLabel: boolean = false;
  private mouseDownX: number = 0;
private mouseDownY: number = 0;

private resizingLabelId: number | null = null;
private resizeScaleX = 1;
private resizeScaleY = 1;

  treeControl = new NestedTreeControl<FoodNode>(node => node.children);
  dataSource = new MatTreeNestedDataSource<FoodNode>();
  TREE_DATA:any
  selectedPageId: any;
  selectedPageName:any
  lineName: any;
  selectedNode: FoodNode | null = null;
  private scaleFactor: number = 1;
  private readonly zoomStep: number = 0.1;
  clickTimeout: any = null;
  clickDelay: number = 250; 
  
  linesName: any;
  sensorPayload: {
    Existingsensors: {
      id: number | undefined;
      x: number; y: number; type: string;
    }[];
  } | undefined;
  hasUnsavedChanges: boolean=false;
  lineMoved:boolean =false;
  editIcon = new Image();
  deleteIcon = new Image();
  resizeIcon=new Image();
  iconsLoaded = false;
  selectedLineIndices: number[] = [];
  copiedLine: any = null;
  selectedLabelIds: number[] = [];
copiedLabels: any[] = [];
selectedSensorIds: number[] = [];
sensorClipboard: any[] = [];
  pastedLineNames: any[] = [];
  importedPageId: any;
  newName: any;
  newlabels: any[] = [];
  selectedTrees: any[] = [];
  availableTrees:any[]=[];
  selectedTreeIds: number[] = [];
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

      constructor(private readonly dialog:MatDialog,private readonly sharedService:SharedService,
        private readonly labelSyncService:DtsManagementService, private readonly socketService:SocketService,
    private readonly dtsService:DtsManagementService,private readonly floorService:FloormappingService){
      this.getRoleid();

   }

  ngOnInit(): void {
    this.onGetPageList();
     this.backgroundImage.src = '';
     this.backgroundImage.onload = () => {
      this.drawImages();
    };
    const saved = localStorage.getItem("importCounts");
    if (saved) {
      this.importCounts = JSON.parse(saved);
    }
    this.ctx = this.canvasElement.nativeElement.getContext('2d')!;
    this.initializeCanvas();
    this.editIcon.src = 'assets/editIcon.png';
    this.deleteIcon.src = 'assets/deleteIcon.png';
    this.resizeIcon.src='assets/resize.png'
  
    this.editIcon.onload = () => this.drawLabels();
    this.deleteIcon.onload = () => this.drawLabels();
}
private saveImportCounts() {
  localStorage.setItem("importCounts", JSON.stringify(this.importCounts));
}
private notifyLabelChange() {
   const canvas = this.canvasElement.nativeElement;
  const labelPayloads = this.newlabels.map((label:any) => {
    const {
      _editBox,
      _deleteBox,
      _resizeBox,
      _textBox,
      _backgroundBox,
      bottom,right,
      ...cleanLabel
    } = label;

    const payload: any = {
      ...cleanLabel,
      pageId: this.selectedPageId,
      left: cleanLabel.left / canvas.width,
      top: cleanLabel.top / canvas.height,
      width: cleanLabel.width,
      height: cleanLabel.height ,
     
    };
     if (payload.id === undefined) delete payload.id;

    return payload;
  });
console.log(labelPayloads)
this.dtsService.addLabeldata(labelPayloads).subscribe((Response:any)=>{

})
}

getRoleid(){
  this.roleId= this.sharedService.getroleId();
 }
onGetPageList(){
  this.dtsService.getPageList().subscribe((response:any)=>{
    this.TREE_DATA=response.data
    this.dataSource.data = this.TREE_DATA;
    if (this.TREE_DATA && this.TREE_DATA.length > 0) {
      const firstNode = this.TREE_DATA[0];
      this.onPageClick(firstNode);
    }
    this.loadAvailableTrees();

    })
}

hasChild = (_: number, node: FoodNode) => !!node.children && node.children.length > 0;
onTreeSelectionChange() {
  this.selectedTrees = this.TREE_DATA.filter((tree: any) =>
    this.selectedTreeIds.includes(tree.id)
  );

  console.log("Selected Trees (full objects):", this.selectedTrees);
}
loadAvailableTrees() {
  if (this.dataSource?.data) {
    this.availableTrees = this.dataSource.data
      .filter((tree: any) => tree.parentId === null)
      .map((tree: any) => ({
        id: tree.id,
        name: tree.name
      }));
      console.log("Available Trees for dropdown:", this.availableTrees);  }}
initializeCanvas() {
  const canvas = this.canvasElement.nativeElement;

  this.ctx.strokeStyle = this.selectedColor;
  this.ctx.lineWidth = this.selectedThickness;

  this.redrawBackgroundImage();
  this.drawLinecoordinates();
  this.drawImages();
  this.drawLabels();
}

onCanvasDoubleClick(event: MouseEvent) {
  const rect = this.canvasElement.nativeElement.getBoundingClientRect();
  const x = (event.clientX - rect.left) / this.scaleFactor;
  const y = (event.clientY - rect.top) / this.scaleFactor;
 
  const newPointIndex = this.newPoints.findIndex(point =>
    this.isPointClicked(x, y, point.x, point.y)
  );
  

  const clickedSensor = this.imagesOnCanvas.find(sensor => 
    x >= sensor.x && 
    x <= sensor.x + sensor.width && 
    y >= sensor.y && 
    y <= sensor.y + sensor.height
  );

 if (newPointIndex !== -1) {

    const point = this.newPoints[newPointIndex];
    const pointKey = `${point.x},${point.y}`;
    const existingData = this.pointDataMap.get(pointKey) || {};
    this.openDialog({ x: point.x, y: point.y, in:point.in,out:point.out });
  } 
  else {
    this.newPoints.push({ x, y });
    
    this.redrawCanvas();
  }
 
}
selectedLineIds: number[] = []; 
onCanvasClick(event: MouseEvent) {
  if (this.suppressClick) {
    this.suppressClick = false; 
    return; 
  }
  if (this.clickTimeout) {
    clearTimeout(this.clickTimeout);
    this.clickTimeout = null;
    return; 
  }

  this.clickTimeout = setTimeout(() => {
    this.clickTimeout = null;

    const rect = this.canvasElement.nativeElement.getBoundingClientRect();
    const x = (event.clientX - rect.left) / this.scaleFactor;
    const y = (event.clientY - rect.top) / this.scaleFactor;

    for (const label of this.labels) {
      const { _editBox, _deleteBox, _resizeBox, _textBox, _backgroundBox } = label;
    
      const isInside = (box: any, margin: number = 0) =>
        box &&
        x >= box.x - margin &&
        x <= box.x + box.width + margin &&
        y >= box.y - margin &&
        y <= box.y + box.height + margin;
    
      const clickedEdit = isInside(_editBox);
      const clickedDelete = isInside(_deleteBox);
      const clickedText = isInside(_textBox);
      const clickedBox = isInside(_backgroundBox);
      const clickedResize = isInside(_resizeBox);
    
     
      if (clickedEdit) {
        this.editLabel(label);
        return;
      }
    
      if (clickedDelete) {
        this.confirmDeleteLabel(label.id);
        return;
      }
    
      if (clickedResize) {
        return; 
      }
    
      if (clickedText && label.parentId) {
        this.navigateToLabelLinkedPage(label.parentId);
        return;
      }
    
      if (clickedBox && !clickedEdit && !clickedDelete && !clickedText && !clickedResize) {
        const index = this.selectedLabelIds.indexOf(label.id);
        if (index === -1) {
          this.selectedLabelIds.push(label.id);
        } else {
          this.selectedLabelIds.splice(index, 1);
        }
        this.redrawCanvas();
        return; 
      }
    }
    
    let clickedSensor = false;

    for (const sensor of this.imagesOnCanvas) {
      const iconWidth = sensor.width || 35;
      const iconHeight = sensor.height || 35;
    
      if (
        x>= sensor.x &&
       x<= sensor.x + iconWidth &&
        y >= sensor.y &&
       y <= sensor.y + iconHeight
      ) {
        clickedSensor = true;
    
        const idx = this.selectedSensorIds.indexOf(sensor.id!);
        if (idx === -1) {
          this.selectedSensorIds.push(sensor.id!);
        } else {
          this.selectedSensorIds.splice(idx, 1);
        }
    
        break; 
      }
    }
    
    if (clickedSensor) {
      this.redrawCanvas(); 
      return;
    }
   
    let clickedLineId: number | null = null;
const tolerance = 5;

for (const line of this.lineCoordinates) {
  for (let i = 0; i < line.forwardPoints.length - 1; i++) {
    const p1 = line.forwardPoints[i];
    const p2 = line.forwardPoints[i + 1];

    if (this.isPointNearLineSegment(x, y, p1.x, p1.y, p2.x, p2.y, tolerance)) {
      clickedLineId = line.id;
      break;
    }
  }
  if (clickedLineId) break;
}

if (clickedLineId !== null) {
  const idx = this.selectedLineIds.indexOf(clickedLineId);
  if (idx === -1) {
    this.selectedLineIds.push(clickedLineId);
  } else {
    this.selectedLineIds.splice(idx, 1);
  }
  this.redrawCanvas();
  return;
}

  }, this.clickDelay);
}


private isPointNearLineSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tolerance: number
): boolean {
  const lineLen = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
  if (lineLen === 0) return false;

  const t =
    ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) /
    (lineLen ** 2);

  if (t < 0 || t > 1) return false; 

  const closestX = x1 + t * (x2 - x1);
  const closestY = y1 + t * (y2 - y1);

  const dist = Math.sqrt((px - closestX) ** 2 + (py - closestY) ** 2);
  return dist <= tolerance;
}


navigateToLabelLinkedPage(pageId: number) {
  const node = this.findNodeById(this.TREE_DATA, pageId);
  if (node) {
    this.expandToNode(node);

    this.onPageClick(node);
  }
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
findNodeById(nodes: any[], id: number): any {
  for (let node of nodes) {
    if (node.id === id) {
      return node;
    } else if (node.children) {
      const result = this.findNodeById(node.children, id);
      if (result) return result;
    }
  }
  return null;
}

confirmSensorDelete(id: any) {
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the Sensor?',
      heading:''
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDeleteSensor(id);
      this.getLinesCoordinates();
      this.hasUnsavedChanges=true;
    }
  }
);
}
onDeleteSensor(id: number) {
  this.dtsService.deleteSensor({id:id}).subscribe((response: any) => {
    this.setResponseStatusMessage(response);
    this.getLinesCoordinates();

  }, 
    (  error: any) => {
    console.error('Error deleting sensor', error);
  });
}

@HostListener('contextmenu', ['$event'])

onCanvasRightClick(event: MouseEvent) {
  event.preventDefault(); 

  const rect = this.canvasElement.nativeElement.getBoundingClientRect();
  const mouseX = (event.clientX - rect.left) / this.scaleFactor;
  const mouseY = (event.clientY - rect.top) / this.scaleFactor;

  const tolerance = 6; 

  const clickedSensor = this.imagesOnCanvas.find(sensor =>
    mouseX >= sensor.x &&
    mouseX <= sensor.x + sensor.width &&
    mouseY >= sensor.y &&
    mouseY <= sensor.y + sensor.height
  );

  if (clickedSensor) {
    if (clickedSensor.id) {
      this.confirmSensorDelete(clickedSensor.id);
    } else {
      const dialogRef = this.dialog.open(ConfirmationdialogComponent, {
        data: { msg: 'Are you sure you want to delete this Sensor?', heading: '' },
        width: '30%',
        disableClose: true
      });

      dialogRef.componentInstance.confirmClicked.subscribe(response => {
        if (response) {
          // remove from canvas
          this.imagesOnCanvas = this.imagesOnCanvas.filter(s =>
            !(s.x === clickedSensor.x &&
              s.y === clickedSensor.y &&
              s.type === clickedSensor.type)
          );

          // remove from sensors array
          this.sensors = this.sensors.filter(s =>
            !(s.x === clickedSensor.x &&
              s.y === clickedSensor.y &&
              s.type === clickedSensor.type)
          );

          this.redrawCanvas();
        }
      });
    }
    return;
  }

  let closestLine: any = null;
  let closestIndex: number = -1;
  let closestDistance = Infinity;

  const distancePointToSegment = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const vx = bx - ax;
    const vy = by - ay;
    const wx = px - ax;
    const wy = py - ay;

    const lenSq = vx * vx + vy * vy;
    if (lenSq === 0) return Math.sqrt(wx * wx + wy * wy);

    let t = (wx * vx + wy * vy) / lenSq;
    t = Math.max(0, Math.min(1, t));

    const cx = ax + t * vx;
    const cy = ay + t * vy;

    const dx = px - cx;
    const dy = py - cy;

    return Math.sqrt(dx * dx + dy * dy);
  };

  for (let j = 0; j < this.lineCoordinates.length; j++) {
    const line = this.lineCoordinates[j];

    const allSegments = [
      ...(line.forwardPoints || []),
      ...(line.reversePoints || [])
    ];

    if (allSegments.length < 2) continue;

    for (let i = 0; i < allSegments.length - 1; i++) {
      const p1 = allSegments[i];
      const p2 = allSegments[i + 1];

      const dist = distancePointToSegment(mouseX, mouseY, p1.x, p1.y, p2.x, p2.y);

      if (dist < closestDistance) {
        closestDistance = dist;
        closestLine = line;
        closestIndex = j;
      }
    }
  }

  if (closestDistance <= tolerance && closestLine) {
    this.showContextMenuForLine(event, closestLine, closestIndex);
    return;
  }

}

showContextMenuForLine(event: MouseEvent, line: any, index: number) {
  event.preventDefault();
  const contextMenu = document.createElement('div');
  contextMenu.style.position = 'absolute';
  contextMenu.style.top = `${event.clientY}px`;
  contextMenu.style.left = `${event.clientX}px`;
  contextMenu.style.backgroundColor = 'white';
  contextMenu.style.border = '1px solid #ccc';
  contextMenu.style.padding = '10px';
   contextMenu.style.fontSize = '12px';
  contextMenu.style.zIndex = '1000';
  contextMenu.innerHTML = `
    <ul style="list-style: none; padding: 0; margin: 0;">
      <li style="padding: 5px 10px; cursor: pointer;" id="properties">Properties</li>
      <li style="padding: 5px 10px; cursor: pointer;" id="delete">Delete</li>
    </ul>
  `;
  document.body.appendChild(contextMenu);

  document.getElementById('properties')!.onclick = () => {
    this.openPointDetailsDialog(line, index);
    document.body.removeChild(contextMenu);
  };
  document.getElementById('delete')!.onclick = () => {
    this.confirmLineDelete(line.id);
    document.body.removeChild(contextMenu);

  };
  document.onclick = () => {
    if (contextMenu.parentElement) {
      contextMenu.parentElement.removeChild(contextMenu);
    }
  };
}
confirmLineDelete(lineId: number) {
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the fiber path?',
      heading:''
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDeleteLine(lineId);
      this.getLinesCoordinates();
    }
  });
}
onDeleteLine(lineId: number) {
  this.dtsService.deleteLine({id:lineId}).subscribe((response: any) => {
    this.setResponseStatusMessage(response);
    this.getLinesCoordinates();

  }, 
    (  error: any) => {
    console.error('Error deleting line', error);
    // Handle error
  });
}
openPointDetailsDialog(line: any, index: number) {
  const dialogRef = this.dialog.open(PointDetailsComponent, {
    width: '60%',
    height: 'auto',
    data: line
  });

  dialogRef.afterClosed().subscribe((result: any) => {
    if (result && result.coordinates && result.coordinates.length > 0) {
      console.log("Dialog Result:", result);

      const prop=result.coordinates[0]
        this.lineCoordinates[index].name = prop.name;
        this.lineCoordinates[index].fiberColour = prop.fiberColour;
        this.lineCoordinates[index].fiberThickness = prop.fiberThickness;
      this.lineCoordinates[index].forwardPoints = result.coordinates.map((p: any) => ({
        x: p.x,
        y: p.y,
        in: p.forwardIn,
        out: p.forwardOut,
        name: p.name,
  fiberThickness: p.fiberThickness,
  fiberColour: p.fiberColour
      }));

      this.lineCoordinates[index].reversePoints = result.coordinates.map((p: any) => ({
        x: p.x,
        y: p.y,
        in: p.reverseIn,
        out: p.reverseOut,
        name: p.name,
  fiberThickness: p.fiberThickness,
  fiberColour: p.fiberColour
      }));
console.log(this.lineCoordinates,"lineeeeeeeeeee")

      this.points = [
        ...this.lineCoordinates[index].forwardPoints.map((p: any) => ({
          ...p,
          direction: "forward",
          id: this.lineCoordinates[index].id,
         
        })),
        ...this.lineCoordinates[index].reversePoints.map((p: any) => ({
          ...p,
          direction: "reverse",
          id: this.lineCoordinates[index].id,
         
        }))
      ];


      this.redrawCanvas();
    } 
   
  });
}

drawLinecoordinates() {
  for (const line of this.lineCoordinates) {
    const currentLine = line.forwardPoints;
    if (currentLine.length > 1) {
      // --- Normal line ---
      this.ctx.save();
      this.ctx.beginPath();
      this.ctx.moveTo(currentLine[0].x, currentLine[0].y);
      for (let i = 1; i < currentLine.length; i++) {
        this.ctx.lineTo(currentLine[i].x, currentLine[i].y);
      }
      this.ctx.lineWidth = line.fiberThickness || 3;
      this.ctx.strokeStyle = line.fiberColour || 'blue';
      this.ctx.setLineDash([]); 
      this.ctx.stroke();
      this.ctx.closePath();
      this.ctx.restore();
    }

    // --- Selected line overlay ---
    if (this.selectedLineIds.includes(line.id)) {
      this.ctx.save();
      this.ctx.setLineDash([5, 3]); // dashed pattern
      this.ctx.strokeStyle = 'red';
      this.ctx.lineWidth = 5;

      this.ctx.beginPath();
      this.ctx.moveTo(line.forwardPoints[0].x, line.forwardPoints[0].y);
      for (let i = 1; i < line.forwardPoints.length; i++) {
        this.ctx.lineTo(line.forwardPoints[i].x, line.forwardPoints[i].y);
      }
      this.ctx.stroke();
      this.ctx.restore();

      // --- Control point circles ---
      for (const point of line.forwardPoints) {
        this.ctx.save();
        this.ctx.beginPath();
        this.ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        this.ctx.fillStyle = 'black';
        this.ctx.fill();
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();
        this.ctx.restore();
      }
    }
  }

  this.drawPoints();
}

drawPoints() {
  for (let i = 0; i < this.lineCoordinates.length; i++) {
    const line = this.lineCoordinates[i];

    line.forwardPoints.forEach((point: any, index: number) => {
      this.ctx.beginPath();
      this.ctx.fillStyle = line.fiberColour || 'blue';
      this.ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.closePath();

      this.ctx.fillStyle = 'red';
      this.ctx.font = '13px Arial';
      this.ctx.fillText(`${line.name}.${index + 1}`, point.x + 10, point.y + 10);
    });
  }
}

redrawCanvas() {
  this.clearCanvas(); 
  this.redrawBackgroundImage(this.backgroundColour);
  this.drawImages();
  this.drawLinecoordinates();
  this.drawLabels();
  this.newPoints.forEach((point, index) => {
    this.drawPoint(point.x, point.y);
    if (index > 0) {
      const prevPoint = this.newPoints[index - 1];
      this.drawLine(prevPoint.x, prevPoint.y, point.x, point.y);
    }
  });
  
}

isPointClicked(clickX: number, clickY: number, pointX: number, pointY: number): boolean {
  const distance = Math.sqrt((clickX - pointX) ** 2 + (clickY - pointY) ** 2);
  return distance <= this.selectedThickness * 2; 
}

openDialog(i: any) {
  const dialogRef = this.dialog.open(InoutComponent, {
    width: '25%',
    height: '32%',
    data: i
  });

  dialogRef.componentInstance.saveClicked.subscribe((result: any) => {
    if (result) {
      console.log("InOut Dialog Result:", result);

      const pointKey = `${i.x},${i.y}`;
      this.pointDataMap.set(pointKey, result);

      let newpointIndex = this.newPoints.findIndex(p => p.x === i.x && p.y === i.y);
      if (newpointIndex !== -1) {
        this.newPoints[newpointIndex].forwardIn = result.forwardIn;
        this.newPoints[newpointIndex].forwardOut = result.forwardOut;
        this.newPoints[newpointIndex].reverseIn = result.reverseIn;
        this.newPoints[newpointIndex].reverseOut = result.reverseOut;
      }

      let linepointIndex = this.linePoints.findIndex(p => p.x === i.x && p.y === i.y);
      if (linepointIndex !== -1) {
        this.linePoints[linepointIndex].forwardIn = result.forwardIn;
        this.linePoints[linepointIndex].forwardOut = result.forwardOut;
        this.linePoints[linepointIndex].reverseIn = result.reverseIn;
        this.linePoints[linepointIndex].reverseOut = result.reverseOut;
      }

      this.points = [...this.linePoints];
    }

    dialogRef.afterClosed().subscribe(() => {
      this.redrawCanvas();
    });
  });
}


onMouseDown(event: MouseEvent) {
  if (event.button === 2) {
    return;
  }
  this.suppressClick = false;
  if (this.isSelecting) {
    const rect = this.canvasElement.nativeElement.getBoundingClientRect();
    this.selectionStartX = (event.clientX - rect.left) / this.scaleFactor;
    this.selectionStartY = (event.clientY - rect.top) / this.scaleFactor;
    this.selectionWidth = 0;
    this.selectionHeight = 0;
  }

  const rect = this.canvasElement.nativeElement.getBoundingClientRect();
  const mouseX = (event.clientX - rect.left)/this.scaleFactor;
  const mouseY = (event.clientY - rect.top)/this.scaleFactor;
  this.mouseDownX = mouseX;
  this.mouseDownY = mouseY;
  this.isDragging = false; 


  this.imagesOnCanvas.forEach((image, index) => {
    if (
      mouseX >= image.x && mouseX <= image.x + image.width &&
      mouseY >= image.y && mouseY <= image.y + image.height
    ) {
      this.isDragging = true;
      this.draggingImage=image.img

      this.dragImageIndex = index;
      this.offsetX = mouseX - image.x;
      this.offsetY = mouseY - image.y;
      
      return;
    }
  });
  for (const line of this.lineCoordinates) {
    for (const point of line.forwardPoints) {
      const distX = mouseX - point.x;
      const distY = mouseY - point.y;
      const distance = Math.sqrt(distX * distX + distY * distY);
      if (distance <= 5) {
        point.isDragging = true;
        this.offsetX = distX;
        this.offsetY = distY;
        return;
      }
    }
     for (const point of line.reversePoints) {
    const distX = mouseX - point.x;
    const distY = mouseY - point.y;
    const distance = Math.sqrt(distX * distX + distY * distY);
    if (distance <= 5) {
      point.isDragging = true;
      this.offsetX = distX;
      this.offsetY = distY;
      return;
    }
  }
  }
  for (let j = 0; j < this.lineCoordinates.length; j++) {
    const currentLine = this.lineCoordinates[j].forwardPoints;
    for (let i = 0; i < currentLine.length - 1; i++) {
      const p1 = currentLine[i];
      const p2 = currentLine[i + 1];
      const distance =
        Math.abs(
          (p2.y - p1.y) * mouseX -
          (p2.x - p1.x) * mouseY +
          p2.x * p1.y -
          p2.y * p1.x
        ) / Math.sqrt((p2.y - p1.y) ** 2 + (p2.x - p1.x) ** 2);
      if (distance <= 3) {
        this.isLineDragging = true;
        this.dragLineIndex = j;
        this.offsetX = mouseX;
        this.offsetY = mouseY;
        return;
      }
    }
  }


  for (const label of this.labels) {
    const x = label.left;
    const y = label.top;
    const w = label.width;
    const h = label.height;
      // Check if mouse is on the resize handle
const resize = label._resizeBox;
if (
  resize &&
  mouseX >= resize.x && mouseX <= resize.x + resize.width &&
  mouseY >= resize.y && mouseY <= resize.y + resize.height
) {
  this.isResizingLabel = true;
  this.resizingLabelId = label.id;
  return;
}
  
    if (mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h) {
      this.draggingLabelId = label.id;
      this.labelOffsetX = mouseX - x;
      this.labelOffsetY = mouseY - y;
      return;
    }
  }
  
}
onMouseMove(event: MouseEvent) {
  if (event.button === 2) {
    return;
  }
 const rect = this.canvasElement.nativeElement.getBoundingClientRect();
  const mouseX = (event.clientX - rect.left)/this.scaleFactor;
  const mouseY = (event.clientY - rect.top)/this.scaleFactor;
  if (this.isSelecting && event.buttons === 1) { // Left mouse button is pressed
    const rect = this.canvasElement.nativeElement.getBoundingClientRect();
    const currentX = (event.clientX - rect.left) / this.scaleFactor;
    const currentY = (event.clientY - rect.top) / this.scaleFactor;

    this.selectionWidth = currentX - this.selectionStartX;
    this.selectionHeight = currentY - this.selectionStartY;

    this.redrawCanvas();
  } 

if (this.isDragging && this.dragImageIndex !== null) {
  this.suppressClick = true;
  const draggedImage = this.imagesOnCanvas[this.dragImageIndex];

  draggedImage.x = mouseX - this.offsetX;
  draggedImage.y = mouseY - this.offsetY;

  const correspondingSensor = this.imagesOnCanvas.find(sensor => sensor.type === draggedImage.type && sensor.id === draggedImage.id);
  if (correspondingSensor) {
    correspondingSensor.x = draggedImage.x;
    correspondingSensor.y = draggedImage.y;
  } 
  this.clearCanvas();
  this.redrawBackgroundImage(this.backgroundColour);
  this.drawLinecoordinates(); 
  // Draw only the dragged sensor
  this.drawOtherSensors(this.dragImageIndex);
  this.drawLabels();
  this.ctx.drawImage(draggedImage.img, draggedImage.x, draggedImage.y, draggedImage.width, draggedImage.height);
  return;
}

  // Check if any point is currently being dragged
  for (const line of this.lineCoordinates) {
    for (const point of line.forwardPoints) {
      if (point.isDragging) {
        point.x = mouseX - this.offsetX;
        point.y = mouseY - this.offsetY;
        this.redrawCanvas();
        return;
      }
    }
    for (const point of line.reversePoints) {
      if (point.isDragging) {
        point.x = mouseX - this.offsetX;
        point.y = mouseY - this.offsetY;
        this.redrawCanvas();
        return;
      }
    }
  }
 
  if (this.isLineDragging && this.dragLineIndex !== null) {
    this.suppressClick = true;  
    const dx = mouseX - this.offsetX;
    const dy = mouseY - this.offsetY;
  
    // Move forward points
    this.lineCoordinates[this.dragLineIndex].forwardPoints.forEach((point: any) => {
      point.x += dx;
      point.y += dy;
    });
  
    // Move reverse points too
    this.lineCoordinates[this.dragLineIndex].reversePoints.forEach((point: any) => {
      point.x += dx;
      point.y += dy;
    });
  
    this.offsetX = mouseX;
    this.offsetY = mouseY;
  
    this.redrawCanvas();
  }
  
  let cursor = 'default';
  if (this.isResizingLabel && this.resizingLabelId !== null) {
    const label = this.labels.find(l => l.id === this.resizingLabelId);
    if (label) {
      label.width = Math.max(40, mouseX - label.left); 
      label.height = Math.max(20, mouseY - label.top); 
      this.clearCanvas();
      this.redrawCanvas(); 
    }
    return;
  }
  
  if (this.draggingLabelId !== null) {
    this.suppressClick = true;
    const label = this.labels.find(l => l.id === this.draggingLabelId);
    if (label) {
      label.left = mouseX - this.labelOffsetX;
      label.top = mouseY - this.labelOffsetY;
      this.clearCanvas();
      this.redrawCanvas(); 
    }
    return;
  }

for (const label of this.labels) {
  const edit = label._editBox;
  const del = label._deleteBox;
  const text = label._textBox;
const resize =label._resizeBox;
  if (edit && mouseX >= edit.x && mouseX <= edit.x + edit.width && mouseY >= edit.y && mouseY <= edit.y + edit.height) {
    cursor = 'pointer';
    break;
  }
  if (del && mouseX >= del.x && mouseX <= del.x + del.width && mouseY >= del.y && mouseY <= del.y + del.height) {
    cursor = 'pointer';
    break;
  }
  if (text && mouseX >= text.x && mouseX <= text.x + text.width && mouseY >= text.y && mouseY <= text.y + text.height) {
    cursor = 'pointer';
    break;
  }
  if (resize && mouseX >= resize.x && mouseX <= resize.x + resize.width && mouseY >= resize.y && mouseY <= resize.y + resize.height) {
    cursor = 'pointer';
    break;
  }
}

this.canvasElement.nativeElement.style.cursor = cursor;

}

onMouseUp(event: MouseEvent) {
  if (event.button === 2) {
    return;
  }
  this.hasUnsavedChanges = false; 

  this.isDragging = false;
  this.dragImageIndex = null;

  if (this.isSelecting) {
    const ctx = this.ctx;
    const x = Math.min(this.selectionStartX, this.selectionStartX + this.selectionWidth);
    const y = Math.min(this.selectionStartY, this.selectionStartY + this.selectionHeight);
    const width = Math.abs(this.selectionWidth);
    const height = Math.abs(this.selectionHeight);

    this.selectedImageData = ctx.getImageData(x, y, width, height);
    this.isSelecting = false;
  }

  if (this.isResizingLabel && this.resizingLabelId !== null) {
    const resizedLabel = this.labels.find(l => l.id === this.resizingLabelId);
    if (resizedLabel) {
      resizedLabel.width = +resizedLabel.width.toFixed(2);
      resizedLabel.height = +resizedLabel.height.toFixed(2);
      console.log("resizedLabel", resizedLabel);
      this.saveLabelChanges(resizedLabel);
    }
    this.isResizingLabel = false;
    this.resizingLabelId = null;
    return;
  }

  if (this.draggingLabelId !== null) {
    const rect = this.canvasElement.nativeElement.getBoundingClientRect();
    const mouseX = (event.clientX - rect.left) / this.scaleFactor;
    const mouseY = (event.clientY - rect.top) / this.scaleFactor;

    const movedLabel = this.labels.find(l => l.id === this.draggingLabelId);
    if (movedLabel) {
      const dx = Math.abs(mouseX - this.mouseDownX);
      const dy = Math.abs(mouseY - this.mouseDownY);
      movedLabel.left = +movedLabel.left.toFixed(2);
      movedLabel.top = +movedLabel.top.toFixed(2);

      if (dx > 3 || dy > 3) {  
        this.saveLabelChanges(movedLabel);
      }
    }
    this.hasUnsavedChanges = true;
    this.draggingLabelId = null;
  }

  if (this.draggingImage) {
    this.imagesOnCanvas = this.imagesOnCanvas.filter(
      (value, index, self) => index === self.findIndex(t => t.id === value.id)
    );
const canvas = this.canvasElement.nativeElement;

    this.sensorPayload = {
      Existingsensors: this.imagesOnCanvas.map(img => ({
        id: img.id,
        x: img.x / canvas.width,
    y: img.y / canvas.height,
        type: img.type
      }))
    };

    this.draggingImage = null;
    this.clearCanvas();
    this.redrawBackgroundImage(this.backgroundColour);
    this.drawLinecoordinates();
    this.drawImages();
    this.drawLabels();
    
    this.hasUnsavedChanges = true;
  }

  this.lineMoved = false;
  this.isLineDragging = false;
  this.dragLineIndex = null;
  this.points = [];
  
  this.lineCoordinates.forEach((line: any) => {
    line.reversePoints.forEach((rPoint: any, idx: number) => {
      if (line.forwardPoints[idx]) {
        rPoint.x = line.forwardPoints[idx].x;
        rPoint.y = line.forwardPoints[idx].y;
      }
    });
  
    line.forwardPoints.forEach((point: any) => {
      this.points.push({
        id: line.id,
        x: point.x,
        y: point.y,
        in: point.in ?? 0,
        out: point.out ?? 0,
        direction: "forward",
        name: line.name,
        fiberColour: line.fiberColour,
        fiberThickness: line.fiberThickness
      });
      point.isDragging = false;
    });
  
    line.reversePoints.forEach((point: any) => {
      this.points.push({
        id: line.id,
        x: point.x,  
        y: point.y,  
        in: point.in ?? 0,
        out: point.out ?? 0,
        direction: "reverse",
        name: line.name,
        fiberColour: line.fiberColour,
        fiberThickness: line.fiberThickness
      });
      point.isDragging = false;
    });
  
    this.lineMoved = true;
  });
  
  if (this.lineMoved) {
    this.hasUnsavedChanges = true; 
  }

  console.log(this.hasUnsavedChanges);
}
saveLabelChanges(label: any) {
  const canvas = this.canvasElement.nativeElement;
  const payload = {
    name: label.name,
    left: +(label.left / canvas.width).toFixed(6),   // ✅ normalize
    top: +(label.top / canvas.height).toFixed(6), 
    width: +(label.width).toFixed(6),
height: +(label.height).toFixed(6),
    fontsize: label.fontsize,
    colour: label.colour,
    parentId: label.parentId,
    pageId: label.pageId,
    id: label.id
  };

  this.dtsService.updateLabeldata(payload).subscribe({
    next: () => console.log("Label updated successfully", payload),
    error: err => console.error("Failed to update label", err)
  });
}

drawOtherSensors(excludeIndex: number) {
  this.imagesOnCanvas.forEach((sensor, index) => {
    if (index !== excludeIndex && sensor.img instanceof HTMLImageElement) { 
      this.ctx.drawImage(sensor.img, sensor.x, sensor.y, sensor.width, sensor.height);
    }
  });
}

drawPoint(x: number, y: number) {
  this.ctx.fillStyle = this.selectedColor||'blue';
  this.ctx.shadowColor = '#999999';
    this.ctx.beginPath();
  this.ctx.arc(x, y, 5, 0, Math.PI * 2);
  this.ctx.closePath();
  this.ctx.fill();

}

redrawBackgroundImage(backgroundColor?: string) {
  const canvas = this.canvasElement.nativeElement;

  this.ctx.fillStyle = backgroundColor || '#ffffff';
  this.ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (this.backgroundImage) {
    this.ctx.drawImage(this.backgroundImage, 0, 0, canvas.width, canvas.height);
  }
}

clearCanvas() {
  
  this.ctx.clearRect(0, 0, this.canvasElement.nativeElement.width, this.canvasElement.nativeElement.height);
}

drawLine(startX: number, startY: number, endX: number, endY: number) {
  this.ctx.beginPath();
  this.ctx.moveTo(startX, startY);
  this.ctx.lineTo(endX, endY);
  this.ctx.strokeStyle =  this.selectedColor ||'blue';
  this.ctx.lineWidth = this.selectedThickness ||3;  
  this.ctx.stroke();
  this.ctx.closePath();
}

 onSaveClick() {
      const canvas = this.canvasElement.nativeElement;


  if (this.newPoints.length === 0) {
    console.log(this.points)
    // If no new points, proceed without opening the popup
    
    const payload = {
      pageId: this.selectedPageId,
      name: this.selectedPageName,
      lineName: this.lineName,
      existingPoints: this.points.map(point => ({
        id: point.id,
        x: point.x/canvas.width,
        y: point.y/canvas.height,
        in: point.in,
        out: point.out,
        name:point.name,
        direction: point.direction,
      fiberColour:point.fiberColour,
        fiberThickness:point.fiberThickness
      })),
      newPoints: [] 
    };

const scaledNewSensors = this.sensors.map(sensor => ({
  ...sensor,
  x: sensor.x / canvas.width,
  y: sensor.y / canvas.height
}));
    const sensorpayload = {
      pageId: this.selectedPageId,
     newsensors: scaledNewSensors ,
     Existingsensors:this.sensorPayload?.Existingsensors
    };

    this.dtsService.addPath(payload).subscribe((response: any) => {
      if (response.success) {

   this.dtsService.addSensorIcons(sensorpayload).subscribe((response: any) => {

          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: "The layout has been updated successfully."
            },
            
            disableClose: true
          });   
               this.delay();
                this.newPoints = [];
                this.sensors=[]
               this.getLinesCoordinates();
               this.hasUnsavedChanges = false; 
        });
      } 
      
      else {
        this.dialog.open(FailurestatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: response.message
          },
          disableClose: true
        });
      }

    }
  );

  }
  
  
  else {
    // If new points exist, open the popup
    const dialogRef = this.dialog.open(LineNameInputComponentComponent, {
      width: '25%',
      height: '22%',
      data: {
        lineName: this.linesName
      }
    });

    dialogRef.componentInstance.saveClicked.subscribe((result: any) => {
      if (result) {
        this.lineName = result.name;

        const payload = {
          pageId: this.selectedPageId,
          name: this.selectedPageName,
          existingPoints: this.points.map(point => {
            const correspondingLine = this.lineCoordinates.find(line => {
              const allPoints = [...(line.forwardPoints || []), ...(line.reversePoints || [])];
              return allPoints.some((p: { x: number; y: number }) => p.x === point.x && p.y === point.y);
            });
            
            return {
              id: point.id,
    x: point.x/ canvas.width,
    y: point.y / canvas.height,
    in: point.in,
    out: point.out,
    direction: point.direction,
    name: correspondingLine ? correspondingLine.name : 'Unnamed',
    fiberColour: correspondingLine?.fiberColour || this.selectedColor,
    fiberThickness: correspondingLine?.fiberThickness || this.selectedThickness
            };
          }),
         
          newPoints:[
            {
              lineName: this.lineName,
              forwardPoints: this.newPoints.map(p => ({
               x: p.x / canvas.width,
y: p.y / canvas.height,
                in: p.forwardIn??0,
                out: p.forwardOut??0
              })),
              reversePoints: this.newPoints.map(p => ({
               x: p.x / canvas.width,
y: p.y / canvas.height,
                in: p.reverseIn??0,
                out: p.reverseOut??0
              })),
              properties: {
                fiberColour: this.selectedColor,
                fiberThickness: this.selectedThickness
              },
            }
           
          ] 
        
        };

     const scaledNewSensors = this.sensors.map(sensor => ({
  ...sensor,
  x: sensor.x / canvas.width,
  y: sensor.y / canvas.height
}));   
const sensorpayload = {
          pageId: this.selectedPageId,
          newsensors: scaledNewSensors ,
          Existingsensors:this.sensorPayload?.Existingsensors
        };
        console.log(payload)

        this.dtsService.addPath(payload).subscribe((response: any) => {
          if (response.success) {
            this.dtsService.addSensorIcons(sensorpayload).subscribe((response: any) => {

              this.dialog.open(SuccessstatusComponent, {
                width: '25%',
                data: {
                  flag: true,
                  msg: "The layout has been updated successfully."
                },
                disableClose: true
              });
              this.delay();        
              this.newPoints = [];
              this.sensors=[]
             this.getLinesCoordinates();
             this.hasUnsavedChanges = false; 
            });

          } else {
            this.dialog.open(FailurestatusComponent, {
              width: '25%',
              data: {
                flag: true,
                msg: response.message
              },
              disableClose: true
            });
          }
        });
      }
    });
  }

}


async delay() {
  await new Promise(resolve => setTimeout(resolve, 2000));
  this.dialog.closeAll();
}

onAddClick(){
  const updateDialogRef = this.dialog.open(AddImageComponent, {
    width:'25%',
    height:'auto',
    data:{
      id:'',
      type:'add'
        },
    disableClose: true

  })
  updateDialogRef.componentInstance.savebtnClicked.subscribe((result) => {
    this.onGetPageList();
  });
}
onAddChildNodeClick(i:any){
  const updateDialogRef = this.dialog.open(AddImageComponent, {
    width:'25%',
    height:'auto',
  data:{
id:i.id,
type:'add'
  },
    disableClose: true
  })
  updateDialogRef.componentInstance.savebtnClicked.subscribe((result) => {
    this.onGetPageList();
  });
}

onDeleteClick(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete the page?',
      heading:''
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDelete(i);
      this.clearCanvas();
      this.onGetPageList();

    }
  });
}
onDelete(element:any){
this.dtsService.deletePage({ id: element.id }).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
      this.onGetPageList();

})
}
setResponseStatusMessage(response: any) {
  if (response.success) {
    this.dialog.open(SuccessstatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
    this.delay();
  }
  else {
    this.dialog.open(FailurestatusComponent, {
      width: '25%',
      data: {
        flag: true,
        msg: response.message
      },
      disableClose: true
    });
  }
}
onEditClick(node: any) {
  console.log(node)
  const dialogRef = this.dialog.open(AddImageComponent, {
    width: '25%',
    height: 'auto',
    data: { 
      parentId: node.parentId, 
      id: node.id,
      name: node.name,
      imageUrl: node.imageUrl ,
      backgroundColor:node.backgroundColor,
      width:node.width,
      height:node.height,
      type:'edit',
    },
    disableClose: true
  });
  dialogRef.componentInstance.savebtnClicked.subscribe((result: any) => {
    this.onGetPageList();
this.getLinesCoordinates();
  });
}
onPageClick(node: any) {
  console.log(this.hasUnsavedChanges)

  this.selectedNode = node;

  this.selectedPageId = node.id;
  this.selectedPageName = node.name;
  this.scaleFactor = 1;
  const canvas = this.canvasElement.nativeElement;
  canvas.width = this.baseWidth; 
  canvas.height = this.baseHeight; 

  canvas.style.transform = 'scale(1)';
  canvas.style.transformOrigin = 'top left';

  // Clear the canvas and reset transformations
  this.ctx.setTransform(1, 0, 0, 1, 0, 0);
  this.ctx.clearRect(0, 0, canvas.width, canvas.height);
  this.imagesOnCanvas=[];
  this.selectedImageUrl="";
this.lineCoordinates =[];
this.labels=[];
this.sensors = [];
  this.getLinesCoordinates();

  this.hasUnsavedChanges = false;
    this.lineMoved=false; 
  if (node.imageUrl) {
    this.selectedImageUrl="";
    this.selectedImageUrl = environment.imageUrl+node.imageUrl;
    console.log(this.selectedImageUrl)
    this.loadImage();
this.drawLinecoordinates();
this.drawImages();
this.drawLabels();
  } 
  else {
    this.selectedImageUrl = null;
    this.backgroundImage.src = '';
  }
  
}

private loadImage() {
  if (this.selectedImageUrl) {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = `${this.selectedImageUrl}?t=${new Date().getTime()}`;
    image.onload = () => {
      this.ctx.clearRect(0, 0, this.canvasElement.nativeElement.width, this.canvasElement.nativeElement.height);
      this.ctx.drawImage(image, 0, 0, this.canvasElement.nativeElement.width, this.canvasElement.nativeElement.height);
      this.backgroundImage = image;
      this.drawLinecoordinates();
      this.drawImages();
this.drawLabels();

    };
   
  } else {
  
    this.ctx.clearRect(0, 0, this.canvasElement.nativeElement.width, this.canvasElement.nativeElement.height);
  }
}
private normalizeXY(x: number, y: number, canvas: HTMLCanvasElement) {
  // already normalized (new data)
  if (x <= 1 && y <= 1) {
    return { x, y };
  }

  // old data (pixel values)
  return {
    x: x / canvas.width,
    y: y / canvas.height
  };
}
getLinesCoordinates() {
  const payload = { id: this.selectedPageId };

  this.dtsService.getCoordinates(payload).subscribe((response: any) => {
    if (response.success && response.data.specificpage && response.data.specificpage.lines) {
      this.lines = [];
            this.imagesOnCanvas=[];
           
            
      const specificPage = response.data.specificpage;
      const linesData = specificPage.lines;

      const newWidth = specificPage.width || this.baseWidth;
      const newHeight = specificPage.height || this.baseHeight;

      const canvas = this.canvasElement.nativeElement;
      canvas.width = newWidth;
      canvas.height = newHeight;
      canvas.style.transform = 'scale(1)';
      canvas.style.transformOrigin = 'top left';

      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, canvas.width, canvas.height);

      this.backgroundColour = specificPage.backgroundColor || '#ffffff';
      this.ctx.fillStyle = this.backgroundColour;
      this.ctx.fillRect(0, 0, canvas.width, canvas.height);
   

      // this.lineCoordinates = linesData.map((line: any) => {
      //   const scaledForward = (line.forwardPoints || []).map((point: any) => {
      //     return { ...point, x: point.x * canvas.width, y: point.y * canvas.height };
      //   });
      
      //   const scaledReverse = (line.reversePoints || []).map((point: any) => {
      //     return { ...point, x: point.x * canvas.width, y: point.y * canvas.height };
      //   });
      
      //   return {
      //     ...line,
      //     forwardPoints: scaledForward,
      //     reversePoints: scaledReverse,
      //     fromDatabase: true
      //   };
      // });
      
this.lineCoordinates = linesData.map((line: any) => {

  const scaledForward = (line.forwardPoints || []).map((point: any) => {
    const normalized = this.normalizeXY(point.x, point.y, canvas);
    return {
      ...point,
      x: normalized.x * canvas.width,
      y: normalized.y * canvas.height
    };
  });

  const scaledReverse = (line.reversePoints || []).map((point: any) => {
    const normalized = this.normalizeXY(point.x, point.y, canvas);
    return {
      ...point,
      x: normalized.x * canvas.width,
      y: normalized.y * canvas.height
    };
  });

  return {
    ...line,
    forwardPoints: scaledForward,
    reversePoints: scaledReverse,
    fromDatabase: true
  };
});
//       this.imagesOnCanvas = (specificPage.sensors || []).map((sensor: any) => {
//         return {
//           ...sensor,
//         x: sensor.x * canvas.width,
// y: sensor.y * canvas.height,
//           width: sensor.width || 35,  
//           height: sensor.height || 35
//         };
//       });
this.imagesOnCanvas = (specificPage.sensors || []).map((sensor: any) => {

  const normalized = this.normalizeXY(sensor.x, sensor.y, canvas);

  return {
    ...sensor,
    x: normalized.x * canvas.width,
    y: normalized.y * canvas.height,
    width: sensor.width || 35,
    height: sensor.height || 35
  };
});
if (this.sensors.length > 0) {
  const unsavedImages = this.sensors.map(sensor => {
    const imgMeta = this.images.find(img => img.type === sensor.type);

    const newImg = new Image();
    newImg.src = imgMeta?.src || '';

    return {
      ...sensor,
      img: newImg,
      width: imgMeta?.width || 35,
      height: imgMeta?.height || 35
    };
  });

  this.imagesOnCanvas.push(...unsavedImages);
}

      if (linesData.length > 0) {
        this.linesName = linesData[0].name;
      } else {
        this.linesName = null;
      }
// this.labels = (specificPage.labels || []).map((label: any) => ({
//   ...label,
//   left: label.left * canvas.width,
//   top: label.top * canvas.height,
//   width: label.width ,
//   height: label.height
// }));

this.labels = (specificPage.labels || []).map((label: any) => {

  const normalized = this.normalizeXY(label.left, label.top, canvas);

  return {
    ...label,
    left: normalized.x * canvas.width,
    top: normalized.y * canvas.height,
    width: label.width,
    height: label.height
  };
});
console.log(this.labels)
     
      this.pageDataMap.set(this.selectedPageId, {
        lines: this.lineCoordinates,
        sensors: this.imagesOnCanvas,
        labels: this.labels,
        canvas: {
          width:specificPage?.width || 1500,
          height: specificPage?.height || 650,
          backgroundColor: specificPage?.backgroundColor || "#ffffff",
          imageUrl: specificPage?.imageUrl || ""
        }
      });

      this.pageDataMap1.set(this.selectedPageId, {
  lines: specificPage.lines || [],      // ✅ normalized
  sensors: specificPage.sensors || [],  // ✅ normalized
  labels: specificPage.labels || [],    // ✅ normalized
  canvas: {
    width: specificPage?.width || 1500,
    height: specificPage?.height || 650,
    backgroundColor: specificPage?.backgroundColor || "#ffffff",
    imageUrl: specificPage?.imageUrl || ""
  }
});
      if (specificPage.imageUrl) {
  this.selectedImageUrl =
    environment.imageUrl +
    specificPage.imageUrl +
    '?t=' + Date.now();

  this.loadImage();
}
      this.redrawBackgroundImage(this.backgroundColour);
      this.drawLinecoordinates();
      this.drawImages();
      this.drawLabels();
    }
  });
}

drawLines() {
  this.lines.forEach(line => {
    this.drawPoint(line.start.x, line.start.y); 
    this.drawPoint(line.end.x, line.end.y); 
    this.drawLine(line.start.x, line.start.y, line.end.x, line.end.y); 
  });
}
onConnectClick(){
  const dialogRef = this.dialog.open(ConnectionMappingComponent, {
    width: 'auto',
    height: 'auto',
    data: { 
      pageId:this.selectedPageId,
      imageUrl:this.selectedImageUrl,
    
    },
    disableClose: true
  });
  dialogRef.afterClosed().subscribe((result: any) => {
    const componentInstance = dialogRef.componentInstance;
    if (componentInstance?.hasAppliedChanges) {
      console.log("Changes were applied in Connection Mapping.");
      this.hasUnsavedChanges = true;
    } 
    this.getLinesCoordinates();

  });
  dialogRef.componentInstance.savebtnClicked.subscribe((result: any) => {
    this.getLinesCoordinates();

});
 
}
drawLabels() {

  this.labels.forEach((label: any) => {
    const x = label.left;
    const y = label.top ;

    const padding = 8;
    const fontSize = label.fontsize || 14;

    const isLink = !!label.parentId;

    const fontStyle = isLink ? 'bold' : '';
    const fontColor =  label.colour || '#000000'; 

    this.ctx.font = ` ${fontSize}px Arial`;
    this.ctx.fillStyle = fontColor;

    const textWidth = this.ctx.measureText(label.name).width;
    const h = label.height;
    const iconSize = Math.max(14, Math.min(h * 0.6, 20));
    const totalIconWidth = iconSize * 3 + padding * 3;
    const minWidth = textWidth + totalIconWidth + padding * 2;
    const w = Math.max(minWidth, label.width || 0);
    
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(x, y, w, h);
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 1.5; 
    this.ctx.strokeRect(x, y, w, h);
    const textX = x + padding;
    this.ctx.font = `${fontStyle} ${fontSize}px Arial`;
    this.ctx.fillStyle = fontColor;
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label.name, x + padding, y + h / 2);
    label._backgroundBox = {
      x: x,
      y: y,
      width: w,
      height: h
    };
    
    if (isLink) {
      label._textBox = {
        x: textX,
        y: y,
        width: textWidth,
        height: h
      };
    }
    if (isLink) {
const underlineY = y + h / 2 + fontSize / 3 - 2; 
      const underlineStartX = x + padding;
      const underlineEndX = underlineStartX + textWidth+5;

      this.ctx.beginPath();
      this.ctx.moveTo(underlineStartX, underlineY);
      this.ctx.lineTo(underlineEndX, underlineY);
      this.ctx.lineWidth = 1.5;
      this.ctx.strokeStyle = "blue";
      this.ctx.stroke();
    }
    if (this.selectedLabelIds.includes(label.id)) {
      console.log("labelselected",label.id)
      this.ctx.setLineDash([4, 2]);
      this.ctx.strokeStyle = 'orange';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(label._backgroundBox.x, label._backgroundBox.y, label._backgroundBox.width, label._backgroundBox.height);
      this.ctx.setLineDash([]);
    }
    
const iconY = y + (h - iconSize) / 2;

const resizeX = x + w - iconSize - padding;
const deleteX = resizeX - iconSize - padding;
const editX = deleteX - iconSize - padding;

if (this.editIcon) {
  this.ctx.drawImage(this.editIcon, editX, iconY, iconSize, iconSize);
}
if (this.deleteIcon) {
  this.ctx.drawImage(this.deleteIcon, deleteX, iconY, iconSize, iconSize);
}
if (this.resizeIcon?.complete) {
  this.ctx.drawImage(this.resizeIcon, resizeX, iconY, iconSize, iconSize);
}

label._editBox = { x: editX, y: iconY, width: iconSize, height: iconSize };
label._deleteBox = { x: deleteX, y: iconY, width: iconSize, height: iconSize };
label._resizeBox = { x: resizeX, y: iconY, width: iconSize, height: iconSize };

  
    
  });  
  
}

  onDragStart(event: DragEvent, image: any) {
    const imgElement = new Image();
    imgElement.src = image.src;
    imgElement.width = image.width ;
    imgElement.height = image.height;
    imgElement.onload = () => {
      this.draggingImage = imgElement;
      this.offsetX = event.offsetX;
      this.offsetY = event.offsetY;
      this.draggingImageType = image.type;
    };

    event.dataTransfer!.setData('text/plain', '');
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    if (this.draggingImage) {
      const rect = this.canvasElement.nativeElement.getBoundingClientRect();
      const x = (event.clientX - rect.left -this.draggingImage.width / 2) / this.scaleFactor;
      const y = (event.clientY - rect.top -this.draggingImage.width / 2) / this.scaleFactor;

      this.imagesOnCanvas.push({
        img: this.draggingImage,
        x: x,
        y: y,
        width: this.draggingImage.width,
        height: this.draggingImage.height,
        type: this.draggingImageType,
      });
      const dialogRef = this.dialog.open(SensorNamesComponent, {
        width: '30%'
      });
      dialogRef.componentInstance.saveClicked.subscribe((result: any) => {
        if (result) {
          this.sensors.push({
                  x: x,
                  y: y,
                  type: this.draggingImageType,
                  name: result.name 
                })
        }
      });
    
      this.draggingImage = null;
      this.drawImages();
      this.drawLinecoordinates();
      this.hasUnsavedChanges = true;
    }
  }

  drawImages() {
  this.imagesOnCanvas.forEach(sensor => {
    const imageDef = this.images.find(img => img.type === sensor.type);
    if (!imageDef) return;

    const imgElement = new Image();
    imgElement.src = imageDef.src;

    imgElement.onload = () => {
      sensor.img = imgElement; 

      this.ctx.drawImage(
        imgElement,
        sensor.x,
        sensor.y,
        sensor.width || imageDef.width || 35,
        sensor.height || imageDef.height || 35
      );

      if (this.selectedSensorIds.includes(sensor.id!)) {
  const centerX = sensor.x + (sensor.width || 35) / 2;
  const centerY = sensor.y + (sensor.height || 35) / 2;
  const radius = ((sensor.width || 35) / 2);

  this.ctx.save();
  this.ctx.setLineDash([5, 3]);
  this.ctx.beginPath();
  this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  this.ctx.strokeStyle = "orange";
  this.ctx.lineWidth = 2;
  this.ctx.stroke();
  this.ctx.restore();

 
}
    };
  });
}
  removeDuplicateSensors() {
    this.imagesOnCanvas = this.imagesOnCanvas.filter(
      (sensor, index, self) =>
        index === self.findIndex(t =>
          (t.id !== undefined && sensor.id !== undefined)
            ? t.id === sensor.id  
            : (t.type === sensor.type && t.x === sensor.x && t.y === sensor.y) 
        )
    );
  }
  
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
  const canvasEl = this.canvasElement?.nativeElement;
    const ctx = this.ctx;

  if (!ctx || !this.backgroundImage) return;

  ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);

  canvasEl.style.transform = `scale(${this.scaleFactor})`;
  canvasEl.style.transformOrigin = 'top left'; 
  canvasEl.parentElement?.style.setProperty('overflow', 'auto');
 
 this.redrawCanvas()
}

onAddstaticlabel(){
  const canvas = this.canvasElement.nativeElement;
  const dialogRef = this.dialog.open(StaticLabelComponent, {
    width: '25%',
    height: 'auto',
    data: { 
      pageId:this.selectedPageId,
        canvasWidth: canvas.width,
  canvasHeight: canvas.height,
      imageUrl:this.selectedImageUrl,
      title:"add"
    },
    disableClose: true
  });
  dialogRef.componentInstance.saveClicked.subscribe((result) => {
  ;
    this.getLinesCoordinates();
  });
}

scaleCoordinates(originalX: number, originalY: number, newWidth: number, newHeight: number) {
  const scaleX = newWidth / this.baseWidth;
  const scaleY = newHeight / this.baseHeight;
  return {
    x: originalX * scaleX,
    y: originalY * scaleY
  };
}
editLabel(label: Label) {
  console.log("click")
  const dialogRef = this.dialog.open(StaticLabelComponent, {
    width: '25%',
    height: 'auto',
    data: {
      label: label,
      pageId: this.selectedPageId,
      title:"edit",
      canvasWidth: this.canvasElement.nativeElement.width,
      canvasHeight: this.canvasElement.nativeElement.height,
    },
    disableClose: true
  });

 
  dialogRef.componentInstance.saveClicked.subscribe((result) => {
    this.getLinesCoordinates();
  });
}

confirmDeleteLabel(id: number) {
  const dialogRef = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this label?',
      heading: 'Delete Label'
    },
    width: '30%',
    disableClose: true
  });

  dialogRef.componentInstance.confirmClicked.subscribe((confirm: boolean) => {
    if (confirm) {
      this.deleteLabel(id);
    }
  });
}
deleteLabel(id:any){
  this.dtsService.deleteLabel({ id: id }).subscribe((response:any)=>{
    this.setResponseStatusMessage(response);
          this.getLinesCoordinates();
    
    })
}
drawSelectionRectangle() {
  const ctx = this.ctx;

  ctx.strokeStyle = 'red';
  ctx.lineWidth = 5;
  ctx.setLineDash([5, 5]); 
  ctx.strokeRect(
    Math.min(this.selectionStartX, this.selectionStartX + this.selectionWidth),
    Math.min(this.selectionStartY, this.selectionStartY + this.selectionHeight),
    Math.abs(this.selectionWidth),
    Math.abs(this.selectionHeight)
  );
  ctx.setLineDash([]); 
}
onSelect() {
  this.isSelecting = true; 
  this.selectedImageData = null; 
  console.log('Selection mode activated.');
}

onCut() {
  if (
    this.selectedLineIds.length === 0 &&
    this.selectedLabelIds.length === 0 &&
    this.selectedSensorIds.length === 0
  ) {
    alert("Please select the items from the page to Cut.");
    return;
  }
 
  if (this.selectedLineIds.length > 0) {
    this.copiedLine = this.selectedLineIds.map(lineId  => {
      const origLine = this.lineCoordinates.find(l => l.id === lineId);
      if (!origLine) return null;      // Make a deep copy for the clipboard, strip IDs
      const copy = JSON.parse(JSON.stringify(origLine));
      this.dtsService.deleteLine({id:copy.id}).subscribe((response: any) => {
        this.getLinesCoordinates();
    
      })
console.log(copy)
      return copy;
    });

    this.lineCoordinates = this.lineCoordinates.filter(line => 
      !this.selectedLineIds.includes(line.id)
    );
    this.selectedLineIds = [];
  }
  // Cut labels → treat as new
  if (this.selectedLabelIds.length > 0) {
    this.copiedLabels = this.labels
      .filter(l => this.selectedLabelIds.includes(l.id))
      .map(l => {
        const newLabel = { ...l };
        this.dtsService.deleteLabel({ id: newLabel.id }).subscribe((response:any)=>{
        this.getLinesCoordinates();
          
          })
        return newLabel;
      });
    this.labels = this.labels.filter(l => !this.selectedLabelIds.includes(l.id));
    this.selectedLabelIds = [];
  }

  // Cut sensors → treat as new
  this.sensorClipboard = this.imagesOnCanvas
    .filter(s => this.selectedSensorIds.includes(s.id!))
    .map(s => {
      const newSensor = { ...s, img: s.img };
      if (typeof newSensor.id === 'number') {
        this.dtsService.deleteSensor({id:newSensor.id}).subscribe((response: any) => {
          this.getLinesCoordinates();
      
        } )  
         }
            delete newSensor.id; // no ID
            console.log(newSensor)
      return newSensor;
    });
  this.imagesOnCanvas = this.imagesOnCanvas.filter(
    s => !this.selectedSensorIds.includes(s.id!)
  );
  this.selectedSensorIds = [];

  this.redrawCanvas();
}

onCopy() {
  // Copy lines as new
  if (
    this.selectedLineIds.length === 0 &&
    this.selectedLabelIds.length === 0 &&
    this.selectedSensorIds.length === 0
  ) {
    alert("Please select the items from the page to Copy.");
    return;
  }
 
  if (this.selectedLineIds.length > 0) {
    this.copiedLine = this.selectedLineIds.map(lineId => {
      const origLine = this.lineCoordinates.find(l => l.id === lineId);
      if (!origLine) return null;
  
      const newLine = JSON.parse(JSON.stringify(origLine));
      delete newLine.id;
      newLine.forwardPoints?.forEach((p: any) => delete p.id);
      newLine.reversePoints?.forEach((p: any) => delete p.id);
      return newLine;
    }).filter(l => l !== null);
  }

  // Copy labels as new
  if (this.selectedLabelIds.length > 0) {
    this.copiedLabels = this.labels
      .filter(l => this.selectedLabelIds.includes(l.id))
      .map(l => {
        const newLabel = { ...l };
        return newLabel;
      });
  }

  this.sensorClipboard = this.imagesOnCanvas
    .filter(s => this.selectedSensorIds.includes(s.id!))
    .map(s => {
      const newSensor = { ...s, img: s.img };
      delete newSensor.id;
      return newSensor;
    });
}

onPaste() {
  // Paste copied lines
  if (
    (!this.copiedLine || this.copiedLine.length === 0) &&
    (!this.copiedLabels || this.copiedLabels.length === 0) &&
    (!this.sensorClipboard || this.sensorClipboard.length === 0)
  ) {
    alert("Please cut or copy items before pasting.");
    return;
  }
 this.newlabels=[];
//  this.lineCoordinates=[];
  if (this.copiedLine?.length) {
    for (const line of this.copiedLine) {
      const newLine = JSON.parse(JSON.stringify(line));
      delete newLine.id;
      newLine.name = `${newLine.name}`;
      this.pastedLineNames.push(newLine.name);
      newLine.forwardPoints = newLine.forwardPoints?.map((p: any) => ({
        ...p,
        x: p.x ,
        y: p.y 
      })) || [];

      newLine.reversePoints = newLine.reversePoints?.map((p: any) => ({
        ...p,
        x: p.x ,
        y: p.y 
      })) || [];
      this.lineCoordinates.push(newLine);
    }
  }

  // Paste copied labels
  if (this.copiedLabels?.length) {
    for (const label of this.copiedLabels) {
      const newLabel = { ...label };
      delete newLabel.id;
      newLabel.top = (newLabel.top || 0) ;
      newLabel.left = (newLabel.left || 0) ;
      console.log(newLabel)
      this.labels.push(newLabel);
      this.newlabels.push(newLabel);
    }
  }

  // Paste copied sensors
  if (this.sensorClipboard?.length) {
    const pasted = this.sensorClipboard.map(sensor => {
      const newSensor = { ...sensor };
      delete newSensor.id;
      newSensor.x ;
      newSensor.y ;
      return newSensor;
    });
    this.imagesOnCanvas.push(...pasted);
  }

  this.saveAllChanges(); 
  this.notifyLabelChange();
  this.redrawCanvas();

  this.selectedLineIds = []
  this.selectedLabelIds= [] 
  this.selectedSensorIds =[]
  this.copiedLine = [];
  this.copiedLabels = [];
  this.sensorClipboard = [];
}
private saveAllChanges() {
  const existingPoints: any[] = [];
  let newPoints: any[] = [];

       const canvas = this.canvasElement.nativeElement;

  this.lineCoordinates.forEach(line => {
    if (line.id !== undefined) {
      (line.forwardPoints || []).forEach((p: any) => {
        existingPoints.push({
          id: line.id,
          x: p.x/canvas.width,
          y: p.y/canvas.height,
          in: p.in ?? 0,
          out: p.out ?? 0,
          direction: "forward",
          name: line.name,
          fiberColour: line.fiberColour,
          fiberThickness: line.fiberThickness
        });
      });
      (line.reversePoints || []).forEach((p: any) => {
        existingPoints.push({
          id: line.id,
          x: p.x/canvas.width,
          y: p.y/canvas.height,
          in: p.in ?? 0,
          out: p.out ?? 0,
          direction: "reverse",
          name: line.name,
          fiberColour: line.fiberColour,
          fiberThickness: line.fiberThickness
        });
      });

    } else {
      //  New line → keep forward/reverse arrays
      newPoints.push({
        lineName: line.name,
        forwardPoints: (line.forwardPoints || []).map((p: any) => ({
          x: p.x/canvas.width,
          y: p.y/canvas.height,
          in: p.in ?? 0,
          out: p.out ?? 0
        })),
        reversePoints: (line.reversePoints || []).map((p: any) => ({
          x: p.x/canvas.width,
          y: p.y/canvas.height,
          in: p.in ?? 0,
          out: p.out ?? 0
        })),
        properties: {
          fiberColour: line.fiberColour,
          fiberThickness: line.fiberThickness
        }
      });
    }
  });
  // Classify sensors
  const existingSensors = this.imagesOnCanvas
    .filter(s => s.id !== undefined)
    .map(s => ({ ...s, x: s.x / canvas.width, y: s.y / canvas.height  }));
 
 const newSensors = this.imagesOnCanvas
  .filter(s => s.id === undefined)
  .map(s => {
    const { id, ...rest } = s;

    return {
      ...rest,
      x: s.x / canvas.width,
      y: s.y / canvas.height
    };
  });
 

  // Final payload for path API
  const pathPayload = {
    pageId: this.selectedPageId,
    name: this.selectedPageName,
    existingPoints,
    newPoints 
  };

  // Call backend
  // this.dtsService.addPath(pathPayload).subscribe((pathRes: any) => {
  //   if (pathRes.success) {
  //     // Save sensors
  //     this.dtsService.addSensorIcons({
  //       pageId: this.selectedPageId,
  //       newsensors: newSensors,
  //       Existingsensors: existingSensors
  //     }).subscribe();

  //     console.log("All changes saved");
  //   } else {
  //     console.error("Error saving lines:", pathRes.message);
  //   }
  // });
this.dtsService.addPath(pathPayload).subscribe((pathRes: any) => {
  if (pathRes.success) {

    this.dtsService.addSensorIcons({
      pageId: this.selectedPageId,
      newsensors: newSensors,
      Existingsensors: existingSensors
    }).subscribe((sensorRes: any) => {

      console.log("All changes saved");

      // Refresh page data so newly pasted items get DB ids
      this.getLinesCoordinates();

    });

  } else {
    console.error("Error saving lines:", pathRes.message);
  }
});
}

generateNewId(): number {
  return Math.floor(Math.random() * 1000000000);
}

// ---------------- LABEL HELPERS ----------------
private isDuplicateLabel(a: any, b: any): boolean {
  return (
    a.name === b.name &&
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width &&
    a.height === b.height &&
    a.fontsize === b.fontsize &&
    a.colour === b.colour &&
    a.parentId === b.parentId
  );
}

private hasConflictLabel(a: any, b: any): boolean {
  return (
    a.name === b.name &&
    a.top === b.top &&
    a.left === b.left &&
    (
      a.colour !== b.colour ||
      a.fontsize !== b.fontsize ||
      a.width !== b.width ||
      a.height !== b.height
    )
  );
}

// ---------------- SENSOR HELPERS ----------------
private isDuplicateSensor(a: any, b: any): boolean {
  return (
    a.name === b.name &&
    a.type === b.type &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height
  );
}

private hasConflictSensor(a: any, b: any): boolean {
  return (
    a.x === b.x &&
    a.y === b.y &&
    (
      a.type !== b.type ||
      a.name !== b.name ||
      a.width !== b.width ||
      a.height !== b.height
    )
  );
}

private isDuplicateLine(a: any, b: any): boolean {
  if (a.name !== b.name) return false;

  // Check forwardPoints
  if ((a.forwardPoints?.length || 0) !== (b.forwardPoints?.length || 0)) return false;
  const sameForward = a.forwardPoints.every((p: any, i: number) =>
    p.x === b.forwardPoints[i].x &&
    p.y === b.forwardPoints[i].y &&
    p.in === b.forwardPoints[i].in &&
    p.out === b.forwardPoints[i].out
  );

  // Check reversePoints
  if ((a.reversePoints?.length || 0) !== (b.reversePoints?.length || 0)) return false;
  const sameReverse = a.reversePoints.every((p: any, i: number) =>
    p.x === b.reversePoints[i].x &&
    p.y === b.reversePoints[i].y &&
    p.in === b.reversePoints[i].in &&
    p.out === b.reversePoints[i].out
  );

  return sameForward && sameReverse &&
    a.fiberColour === b.fiberColour &&
    a.fiberThickness === b.fiberThickness;
}

private hasConflictLine(a: any, b: any): boolean {
  if (a.name !== b.name) return false;

  // Check forwardPoints same coordinates
  if ((a.forwardPoints?.length || 0) !== (b.forwardPoints?.length || 0)) return false;
  const sameForwardCoords = a.forwardPoints.every((p: any, i: number) =>
    p.x === b.forwardPoints[i].x &&
    p.y === b.forwardPoints[i].y
  );

  // Check reversePoints same coordinates
  if ((a.reversePoints?.length || 0) !== (b.reversePoints?.length || 0)) return false;
  const sameReverseCoords = a.reversePoints.every((p: any, i: number) =>
    p.x === b.reversePoints[i].x &&
    p.y === b.reversePoints[i].y
  );

  return sameForwardCoords && sameReverseCoords && (
    a.fiberColour !== b.fiberColour ||
    a.fiberThickness !== b.fiberThickness
  );
}


exportToCSV() {
  if (this.selectedPages.length === 0) {
    alert("Please select at least one page to export");
    return;
  }

  const exportRows: any[] = [];

  this.selectedPages.forEach(pageId => {
    const pageData = this.pageDataMap.get(pageId);
    if (!pageData) return;
console.log(pageData)
    const canvas = this.canvasElement.nativeElement;

    // --- Canvas Settings Row ---
    exportRows.push({
      PageId: pageId,
      LineName: "CanvasSettings",
      CanvasWidth: pageData.canvas?.width || canvas.width,
      CanvasHeight: pageData.canvas?.height || canvas.height,
      BackgroundColor: pageData.canvas?.backgroundColor || "#fffff",
      Imageurl: pageData.canvas?.imageUrl || ""
    });

const uniqueLines = new Map<number, any>();
pageData.lines.forEach((line: any) => {
  if (!uniqueLines.has(line.id)) {
    uniqueLines.set(line.id, line);
  }
});
const canvasWidth = pageData.canvas?.width || canvas.width;
const canvasHeight = pageData.canvas?.height || canvas.height;
uniqueLines.forEach((line: any) => {
  const forwardPoints = line.forwardPoints || [];
  const reversePoints = line.reversePoints || [];

  // Align forward and reverse points by index
  const maxLength = Math.max(forwardPoints.length, reversePoints.length);

  for (let i = 0; i < maxLength; i++) {
    const fwd = forwardPoints[i] || {};
    const rev = reversePoints[i] || {};

    exportRows.push({
      PageId: pageId,
      LineName: line.name,
      PointIndex: i + 1,
      X: (fwd.x ?? rev.x ?? 0) / canvasWidth,
    Y: (fwd.y ?? rev.y ?? 0) / canvasHeight,

   
      ForwardIn: fwd.in ?? "",
      ForwardOut: fwd.out ?? "",
      ReverseIn: rev.in ?? "",
      ReverseOut: rev.out ??"",
      FiberThick: line.fiberThickness || "",
      FiberColor: line.fiberColour || "",
      
    });
  }
});

    // --- Sensor Rows (deduped by sensor.id) ---
    const uniqueSensors = new Map<number, any>();
    pageData.sensors.forEach((sensor: any) => {
      if (!uniqueSensors.has(sensor.id)) {
        uniqueSensors.set(sensor.id, sensor);
      }
    });

    uniqueSensors.forEach((sensor: any) => {
      exportRows.push({
        PageId: pageId,
        LineName: "Sensor",
      X: sensor.x / canvasWidth,
Y: sensor.y / canvasHeight,
        SensorType: sensor.type,
        SensorName: sensor.name || "",
        Width: sensor.width,
        Height: sensor.height
      });
    });

    // --- Label Rows (deduped by label.id) ---
    const uniqueLabels = new Map<number, any>();
    pageData.labels.forEach((label: any) => {
      if (!uniqueLabels.has(label.id)) {
        uniqueLabels.set(label.id, label);
      }
    });

    uniqueLabels.forEach((label: any) => {
      exportRows.push({
        PageId: pageId,
        LineName: "Label",
      Top: label.top / canvasHeight,
Left: label.left / canvasWidth,
        Width: label.width,
        Height: label.height,
        FontColour: label.colour,
        FontSize: label.fontsize,
        LabelName: label.name,
        ParentId:label.parentId
      });
    });
  });

  // --- Define consistent headers ---
  const fields = [
    "PageId",
    "ParentId",
    "LineName",
    "PointIndex",
    "X",
    "Y",
    "ForwardIn",
  "ForwardOut",
  "ReverseIn",
  "ReverseOut",
    "FiberThick",
    "FiberColor",
    "SensorType",
    "SensorName",
    "Width",
    "Height",
    "FontColour",
    "FontSize",
    "LabelName",
    "Top",
    "Left",
    "CanvasWidth",
    "CanvasHeight",
    "BackgroundColor",
    "Imageurl"
  ];

  const csv = Papa.unparse({ fields, data: exportRows });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "pages_export.csv";
  link.click();
  this.selectedPages = [];
}

onImportCSV(event: any) {
  const file = event.target.files[0];
  if (!file) return;
  const requiredHeaders = [
    "PageId",
    "ParentId",
    "LineName",
    "PointIndex",
    "X",
    "Y",
    "ForwardIn",
    "ForwardOut",
    "ReverseIn",
    "ReverseOut",
    "FiberThick",
    "FiberColor",
    "SensorType",
    "SensorName",
    "Width",
    "Height",
    "FontColour",
    "FontSize",
    "LabelName",
    "Top",
    "Left",
    "CanvasWidth",
    "CanvasHeight",
    "BackgroundColor",
    "Imageurl"
  ];
  Papa.parse(file, {
    header: true,
    complete: (result) => {
      const rows = result.data as any[];
      console.log(rows);
      const headers = result.meta.fields || [];
      const missing = requiredHeaders.filter(h => !headers.includes(h));
      const extra = headers.filter(h => !requiredHeaders.includes(h));
      if (missing.length > 0 || extra.length > 0) {
        let msg = "File is corrupted.";
        if (missing.length > 0) msg += ` Missing columns: ${missing.join(", ")}`;
        if (extra.length > 0) msg += ` Extra columns: ${extra.join(", ")}`;

        alert(msg);
        (event.target as HTMLInputElement).value = ""; // reset input
        return;
      }
      // Temp storage for grouping lines
      const lineMap: { [key: string]: any } = {};
const canvas = this.canvasElement.nativeElement;
      rows.forEach(row => {
        // -------------------- CANVAS SETTINGS --------------------
        if (row.LineName === 'CanvasSettings') {
          if (row.CanvasWidth) {
            this.canvasElement.nativeElement.width = +row.CanvasWidth;
          }
          if (row.CanvasHeight) {
            this.canvasElement.nativeElement.height = +row.CanvasHeight;
          }
         
        }

        // -------------------- SENSORS --------------------
        else if (row.LineName === 'Sensor') {
          const img = new Image();
          const baseImg = this.images.find(i => i.type === row.SensorType);
          if (baseImg) {
            img.src = baseImg.src;
          }

          const newSensor = {
            x: +row.X * canvas.width,
            y: +row.Y * canvas.height,
            type: row.SensorType,
            name: row.SensorName || '',
            width: +row.Width || 24,
            height: +row.Height || 24,
            img
          };

          const existing = this.imagesOnCanvas.find(s =>
            s.x === newSensor.x && s.y === newSensor.y&&s.type===newSensor.type&&s.name===newSensor.name
          );

          if (existing) {
            if (this.isDuplicateSensor(newSensor, existing)) return; // Skip exact duplicate
            if (this.hasConflictSensor(newSensor, existing)) {
              this.askConflict("Sensor", newSensor.name, () => {
                this.imagesOnCanvas.push(newSensor);
                this.sensors.push({ x: newSensor.x, y: newSensor.y, type: newSensor.type, name: newSensor.name });
              });
            }
          } else {
            this.imagesOnCanvas.push(newSensor);
            this.sensors.push({ x: newSensor.x, y: newSensor.y, type: newSensor.type, name: newSensor.name });
          }
        }

        // -------------------- LABELS --------------------
        else if (row.LineName === 'Label') {
          const newLabel = {
            top: +row.Top * canvas.height,
            left: +row.Left * canvas.width,
            name: row.LabelName,
            colour: row.FontColour || 'black',
            fontsize: row.FontSize || 14,
            parentId: row.ParentId ||null,
            id: null,
            width: +row.Width,
            height: +row.Height,
            pageId: row.PageId || null
          };

          const existing = this.labels.find(l =>
            l.name === newLabel.name &&
            l.top === newLabel.top &&
            l.left === newLabel.left
          );

          if (existing) {
            if (this.isDuplicateLabel(newLabel, existing)) return; // Skip exact duplicate
            if (this.hasConflictLabel(newLabel, existing)) {
              console.log("newLabel",newLabel);
              console.log("existing",existing);
              this.askConflict("Label", newLabel.name, () => {
                this.labels.push(newLabel);
                this.newlabels.push(newLabel);
              });
            }
          } else {
            this.labels.push(newLabel);
            this.newlabels.push(newLabel);
          }
        }

        // -------------------- LINES --------------------
       else if (row.LineName && row.LineName !== 'CanvasSettings') {

  const canvas = this.canvasElement.nativeElement;

  // Start new line when PointIndex is 1
  if (+row.PointIndex === 1) {

    const uniqueKey = `${row.PageId}_${row.LineName}_${Date.now()}_${Math.random()}`;

    lineMap[uniqueKey] = {
      name: row.LineName,
      fiberColour: row.FiberColor || 'black',
      fiberThickness: +row.FiberThick || 2,
      forwardPoints: [],
      reversePoints: [],
      pageId: row.PageId || null
    };
  }

  // Always push into the LAST created line
  const currentKey = Object.keys(lineMap)[Object.keys(lineMap).length - 1];

  lineMap[currentKey].forwardPoints.push({
    x: +row.X * canvas.width,
    y: +row.Y * canvas.height,
    in: row.ForwardIn !== "" ? +row.ForwardIn : null,
    out: row.ForwardOut !== "" ? +row.ForwardOut : null,
    isNew: true
  });

  lineMap[currentKey].reversePoints.push({
    x: +row.X * canvas.width,
    y: +row.Y * canvas.height,
    in: row.ReverseIn !== "" ? +row.ReverseIn : null,
    out: row.ReverseOut !== "" ? +row.ReverseOut : null,
    isNew: true
  });
}
      });

      // -------------------- Finalize LINES --------------------
      const importedLines = Object.values(lineMap);
for (const newLine of importedLines) {
  const existing = this.lineCoordinates.find(l => l.name === newLine.name);

  if (existing) {
    if (this.isDuplicateLine(newLine, existing)) continue; 
    if (this.hasConflictLine(newLine, existing)) {
      this.askConflict("Line", newLine.name, () => {
        this.lineCoordinates.push(newLine);
        this.newPoints.push(newLine);
      });
    }
  } else {
    this.lineCoordinates.push(newLine);
    this.newPoints.push(newLine);
  }
}
console.log(this.newPoints,"importedddddd")
      //  Finally, redraw everything
      setTimeout(() => this.redrawCanvas(), 100);
      this.notifyLabelChange();
      this.saveAllChanges();
    }
  });
}


// -------------------- CONFLICT HANDLER --------------------
private askConflict(type: string, name: string, onConfirm: () => void) {
  const dialogRef = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: `${type} "${name}" already exists at the same position with different properties. Do you want to keep both?`,
      heading: `${type} Conflict`
    },
    width: "45%",
    height: "auto",
    disableClose: true
  });

  dialogRef.afterClosed().subscribe(result => {
    if (result === true) {
      onConfirm();   // apply duplication
    }
  
    // continue checking for next conflict
    this.checkNextConflict(); 
  });
}

private conflictsQueue: { type: string, name: string, action: () => void }[] = [];
private currentIndex = 0;

checkConflicts(allConflicts: any[]) {
  // prepare queue
  this.conflictsQueue = allConflicts;
  this.currentIndex = 0;
  this.checkNextConflict();
}

private checkNextConflict() {
  if (this.currentIndex < this.conflictsQueue.length) {
    const conflict = this.conflictsQueue[this.currentIndex++];
    this.askConflict(conflict.type, conflict.name, conflict.action);
  }
}



selectedPages: number[] = [];

togglePageSelection(pageId: number, checked: boolean) {
  if (checked) {
    if (!this.selectedPages.includes(pageId)) {
      this.selectedPages.push(pageId);
    }
  } else {
    this.selectedPages = this.selectedPages.filter(id => id !== pageId);
  }
}

async exportSelectedNodeToCSV(node: any) {
  const rows: any[] = [];

  //  collect all ids in subtree
  const ids = this.collectPageIds(node);

  //  fetch missing page data
  for (const id of ids) {
    if (!this.pageDataMap1.has(id)) {
      await this.fetchPageData(id);  // calls API and saves to map
    }
  }

  //  build rows from cached data
  this.collectTreeData(node, rows, 0,null);

  // export CSV
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `${node.name || "page"}_subtree.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

private importCounts: { [baseName: string]: number } = {};

onFileSelected(event: any) {
  const requiredHeaders = [
    "PageId","ParentId","PageName","LineName","PointIndex","X","Y",
    "ForwardIn","ForwardOut","ReverseIn","ReverseOut","FiberThick","FiberColor","SensorType","SensorName",
    "Width","Height","FontColour","FontSize","LabelName","Top","Left","LabelParentId",
    "CanvasWidth","CanvasHeight","BackgroundColor","ImageUrl","Level"
  ];
  const file = event.target.files[0];
  Papa.parse(file, {
    header: true,
    skipEmptyLines: true,
    complete: (result) => {
      const rows = result.data as any[];
      const headers = result.meta.fields || [];
      const missing = requiredHeaders.filter(h => !headers.includes(h));
      const extra = headers.filter(h => !requiredHeaders.includes(h));
      if (missing.length > 0 || extra.length > 0) {
        let msg = "File is corrupted.";
        if (missing.length > 0) msg += ` Missing columns: ${missing.join(", ")}`;
        if (extra.length > 0) msg += ` Extra columns: ${extra.join(", ")}`;

        alert(msg);
        (event.target as HTMLInputElement).value = ""; // reset input
        return;
      }

      const grouped: any[][] = [];
      let currentGroup: any[] = [];

      rows.forEach((row) => {
        if (row.PageId && row.PageId.startsWith("--- TREE START")) {
          if (currentGroup.length > 0) {
            grouped.push(currentGroup);
            currentGroup = [];
          }
        } else {
          currentGroup.push(row);
        }
      });
      if (currentGroup.length > 0) grouped.push(currentGroup);

      const trees = grouped.flatMap(g => {
        const roots = this.rebuildTreeFromCSV(g);

        return roots.map((root: any) => {
          //  strip suffix + normalize (trim + lowercase key)
          const baseName = root.name.replace(/_imported_\d+$/, "").trim();
          const key = baseName.toLowerCase();

          // get count if exists, else 0
          const count = this.importCounts[key] ?? 0;

          // apply new name
          root.name = `${baseName}_imported_${count}`;

          // increment counter for next time
          this.importCounts[key] = count + 1;
          this.saveImportCounts();
          console.log("Renamed root:", baseName, "→", root.name, "| counter:", this.importCounts[key]);
          return root;
        });
      });

      console.log("Imported Trees:", trees, this.importCounts);
      this.importTree(trees);
    }
  });
}

private rebuildTreeFromCSV(rows: any[]): any[] {
  const pagesMap: Map<string, any> = new Map();

  //  Collect pages
  rows.forEach((row) => {
    const key = row.PageId;

    if (!pagesMap.has(key)) {
      pagesMap.set(key, {
        id: row.PageId,
        parentId: row.ParentId || null,
        name: row.PageName,
        width: Number(row.CanvasWidth) || 1500,
        height: Number(row.CanvasHeight) || 650,
        backgroundColor: row.BackgroundColor || "#ffffff",
        imageUrl: row.ImageUrl || null,
        lines: [],
        sensorIcons: [],
        labels: [],
        children: []
      });
    }

    const page = pagesMap.get(key);
    // --- Lines ---
if (row.LineName && row.LineName !== "CanvasSettings" && row.LineName !== "Sensor" && row.LineName !== "Label") {
  let line = page.lines.find((l: any) => l.name === row.LineName);
  if (!line) {
    line = {
      name: row.LineName,
      fiberColour: row.FiberColor,
      fiberThickness: row.FiberThick,
      forwardPoints: [],
      reversePoints: []
    };
    page.lines.push(line);
  }

  if (row.X && row.Y) {
    if (row.PointIndex && row.PointIndex.startsWith("F")) {
      line.forwardPoints.push({
        x: Number(row.X),
        y: Number(row.Y),
        in: row.ForwardIn !== "" ? Number(row.ForwardIn) : 0,
        out: row.ForwardOut !== "" ? Number(row.ForwardOut) : 0
      });
    } else if (row.PointIndex && row.PointIndex.startsWith("R")) {
      line.reversePoints.push({
        x: Number(row.X),
        y: Number(row.Y),
        in: row.ReverseIn !== "" ? Number(row.ReverseIn) : 0,
        out: row.ReverseOut !== "" ? Number(row.ReverseOut) : 0
      });
    }
  }
}


    // --- Sensors ---
    if (row.LineName === "Sensor") {
      page.sensorIcons.push({
        name: row.SensorName,
        type: row.SensorType,
        x: Number(row.X),
        y: Number(row.Y),
        width: Number(row.Width),
        height: Number(row.Height)
      });
    }

    // --- Labels ---
    if (row.LineName === "Label") {
      page.labels.push({
        name: row.LabelName,
        width: Number(row.Width),
        height: Number(row.Height),
        colour: row.FontColour,
        fontsize: row.FontSize,
        top: Number(row.Top),
        left: Number(row.Left),
        parentId:row.LabelParentId
      });
    }
  });

  //  Build hierarchy
  const allPages = Array.from(pagesMap.values());
  const lookup: { [id: string]: any } = {};
  allPages.forEach(p => lookup[p.id] = p);

  const roots: any[] = [];
  allPages.forEach(p => {
    if (p.parentId && lookup[p.parentId]) {
      lookup[p.parentId].children.push(p);  //  attach to parent
    } else {
      roots.push(p); //  only root stays at top level
    }
  });

  //  Return tree roots (with nested children)
  return roots;
}

private async importTree(tree: any[]) {
  console.log(tree)
  this.dtsService.importTree(tree).subscribe((response:any)=>{
this.onGetPageList();
  })

}
triggerFile(fileInput: HTMLInputElement) {
  // clear the previous value so selecting the same file again works
  fileInput.value = '';
  fileInput.click();
}
private async importPageRecursively(page: any, parentId: number | null) {
  // 1) Create page
  let attempt = 0;
  let newPoints: any[] = []; 
  let existingPoints:any[]=[];
  const idMap = new Map<number, number>();
  const createPage = () => {
    this.newName = `${page.name}_${attempt}`;
  
    const pagePayload = {
      name:this.newName,
      parentId: page.parentId,
      width: page.width,
      height: page.height,
      backgroundColor: page.backgroundColor,
      imageUrl: page.imageUrl
    };
  
    this.dtsService.addPage(pagePayload).subscribe((response: any) => {
      if (response.success) {
        this.importedPageId = response.pageId;
        idMap.set(page.id, this.importedPageId);
        attempt+1;
      } else {
        console.error("Page creation failed:", response);
      }
    });
  };
  
  createPage();
  
  // 2) Save Lines
if (page.lines && page.lines.length > 0) {
  const linePayload = {
    pageId: this.importedPageId,
    name:this.newName,
    existingPoints:[],
    newPoints: page.lines.map((line: any) => ({
      lineName: line.name,
      properties: {
        fiberThickness: line.fiberThickness,
        fiberColour: line.fiberColour
      },
      points: (line.points || []).map((pt: any) => ({
        x: pt.x,
        y: pt.y,
        in: pt.in,
        out: pt.out
      }))
    }))
  };
console.log(linePayload)
  // await this.dtsService.addPath(linePayload).toPromise();
}


  // 5) Process children
  if (page.children && page.children.length > 0) {
    for (const child of page.children) {
      await this.importPageRecursively(child, this.importedPageId);
    }
  }
}
isTreeSelected(node: any): boolean {
  return this.selectedTrees?.some(t => t.id === node.id) ?? false;
}

isPageSelected(nodeId: number): boolean {
  return this.selectedPages?.includes(nodeId) ?? false;
}

toggleTreeSelection(node: any, checked: boolean) {
  if (checked) {
    this.selectedTrees.push(node);
    console.log(this.selectedTrees)
  } else {
    this.selectedTrees = this.selectedTrees.filter(t => t.id !== node.id);
  }
}
async exportMultipleTreesToCSV() {
  if (!this.selectedTrees || this.selectedTrees.length === 0) {
   alert('Please select at least one tree before exporting.') 
    return;
  }
  const allRows: any[] = [];

  for (const tree of this.selectedTrees) {
    // Separator row
    allRows.push({
      PageId: `--- TREE START: ${tree.name} ---`,
      ParentId:"",
      PageName: "",
      LineName: "",
      PointIndex: "",
      X: "",
      Y: "",
      ForwardIn: "",
      ForwardOut: "",
      ReverseIn:"",
      ReverseOut:"",
      FiberThick: "",
      FiberColor: "",
      SensorType: "",
      SensorName: "",
      Width: "",
      Height: "",
      FontColour: "",
      FontSize: "",
      LabelName: "",
      LabelParentId:"",
      Top: "",
      Left: "",
      CanvasWidth: "",
      CanvasHeight: "",
      BackgroundColor: "",
      ImageUrl: "",
      Level: ""
    });
    
    // 1) collect all page IDs in subtree
    const ids = this.collectPageIds(tree);

    // 2) fetch data for all pages in this tree
    for (const id of ids) {
      if (!this.pageDataMap1.has(id)) {
        await this.fetchPageData(id);
      }
    }

    // 3) collect rows (Canvas, Lines, Sensors, Labels, Recursively)
    this.collectTreeData(tree, allRows, 0,null);

    // blank row between trees
    allRows.push({});
  }

  // 4) Export as CSV
  const csv = Papa.unparse(allRows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `multiple_trees.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  this.selectedTrees = [];
  this.multiSelectMode = false;
}

private collectTreeData(node: any, rows: any[], level: number,parentId: string | null) {
  const pageData = this.pageDataMap1.get(node.id) || { lines: [], sensors: [], labels: [], canvas: {} };

  // sets to avoid duplication
  const exportedLineIds = new Set<number>();
  const exportedSensorIds = new Set<number>();
  const exportedLabelIds = new Set<number>();
  

  // 1) Canvas settings row
  rows.push({
    PageId: node.id,
    ParentId: parentId || "",
    PageName:  node.name || "",
    LineName: "CanvasSettings",
    PointIndex: "",
    X: "",
    Y: "",
    ForwardIn: "",
    ForwardOut: "",
    ReverseIn:"",
    ReverseOut:"",
    FiberThick: "",
    FiberColor: "",
    SensorType: "",
    SensorName: "",
    Width: node.width || "",
    Height: node.height || "",
    FontColour: "",
    FontSize: "",
    LabelName: "",
    Top: "",
    Left: "",
    CanvasWidth: node.width || 1500,
    CanvasHeight: node.height || 650,
    BackgroundColor: node.backgroundColor || "",
    ImageUrl: node.imageUrl || "",
    Level: level
  });
const canvasWidth =
    pageData.canvas?.width || node.width || 1500;

  const canvasHeight =
    pageData.canvas?.height || node.height || 650;

(pageData.lines || []).forEach((line: any) => {
  if (!exportedLineIds.has(line.id)) {
    exportedLineIds.add(line.id);

    // Forward points
    (line.forwardPoints || []).forEach((pt: any, idx: number) => {
      rows.push({
        PageId: node.id,
        PageName: node.name || "",
        LineName: line.name,
        PointIndex: `F${idx + 1}`,   // mark as Forward point
        X: pt.x,   // ✅ convert to percentage
        Y: pt.y , 
        ForwardIn: pt.in,
        ForwardOut: pt.out,
        ReverseIn: "",
        ReverseOut: "",
        FiberThick: line.fiberThickness || "",
        FiberColor: line.fiberColour || "",
        SensorType: "",
        SensorName: "",
        Width: "",
        Height: "",
        FontColour: "",
        FontSize: "",
        LabelName: "",
        Top: "",
        Left: "",
        CanvasWidth: "",
        CanvasHeight: "",
        Level: level
      });
    });

    // Reverse points
    (line.reversePoints || []).forEach((pt: any, idx: number) => {
      rows.push({
        PageId: node.id,
        PageName: node.name || "",
        LineName: line.name,
        PointIndex: `R${idx + 1}`,   // mark as Reverse point
        X: pt.x ,   // ✅ convert to percentage
        Y: pt.y , 
        ForwardIn: "",
        ForwardOut: "",
        ReverseIn: pt.in ,
        ReverseOut: pt.out ,
        FiberThick: line.fiberThickness || "",
        FiberColor: line.fiberColour || "",
        SensorType: "",
        SensorName: "",
        Width: "",
        Height: "",
        FontColour: "",
        FontSize: "",
        LabelName: "",
        Top: "",
        Left: "",
        CanvasWidth: "",
        CanvasHeight: "",
        Level: level
      });
    });
  }
});

  // 3) Sensors
  (pageData.sensors || []).forEach((sensor: any) => {
    if (!exportedSensorIds.has(sensor.id)) {
      exportedSensorIds.add(sensor.id);

      rows.push({
        PageId: node.id,
        PageName: node.name || "",
        LineName: "Sensor",
        PointIndex: "",
        X: sensor.x ,
        Y: sensor.y ,
        In: "",
        Out: "",
        FiberThick: "",
        FiberColor: "",
        SensorType: sensor.type || "",
        SensorName: sensor.name || "",
        Width: sensor.width || "",
        Height: sensor.height || "",
        FontColour: "",
        FontSize: "",
        LabelName: "",
        Top: sensor.top || "",
        Left: sensor.left || "",
        CanvasWidth: "",
        CanvasHeight: "",
        Level: level
      });
    }
  });

  // 4) Labels
  (pageData.labels || []).forEach((label: any) => {
    if (!exportedLabelIds.has(label.id)) {
      exportedLabelIds.add(label.id);

      rows.push({
        PageId: node.id,
        PageName: node.name || "",
        LineName: "Label",
        LabelParentId:label.parentId||"",
        PointIndex: "",
        X: "",
        Y: "",
        In: "",
        Out: "",
        FiberThick: "",
        FiberColor: "",
        SensorType: "",
        SensorName: "",
        Width: label.width || "",
        Height: label.height || "",
        FontColour: label.colour || "",
        FontSize: label.fontsize || "",
        LabelName: label.name || "",
        Top: label.top,   
      Left: label.left ,  
        CanvasWidth: "",
        CanvasHeight: "",
        Level: level
      });
    }
  });

  // 5) Recurse children
  if (node.children && node.children.length > 0) {
    node.children.forEach((child: any) =>
      this.collectTreeData(child, rows, level + 1, node.id)    );
  }
}

private async fetchPageData(pageId: number) {
  return new Promise<void>((resolve, reject) => {
    this.dtsService.getCoordinates({ id: pageId }).subscribe({
      next: (response: any) => {
        if (response.success && response.data.specificpage) {
          const specificPage = response.data.specificpage;

          //  scale + map like in getLinesCoordinates()
          const newWidth = specificPage.width || this.baseWidth;
          const newHeight = specificPage.height || this.baseHeight;

          const scaleX = newWidth / this.baseWidth;
          const scaleY = newHeight / this.baseHeight;

        
const linesData = (specificPage.lines || []).map((line: any) => {
  return {
    ...line,
    forwardPoints: line.forwardPoints || [],
    reversePoints: line.reversePoints || [],
    fromDatabase: true
  };
});
       const sensorsData = (specificPage.sensors || []).map((sensor: any) => {
  return {
    ...sensor,
    x: sensor.x,   // keep percentage as-is
    y: sensor.y,   // keep percentage as-is
    width: sensor.width || 30,
    height: sensor.height || 30
  };
});
          const labelsData = specificPage.labels || [];

          //  store in cache
          this.pageDataMap1.set(pageId, {
            lines: linesData,
            sensors: sensorsData,
            labels: labelsData,
            canvas: {
              width: newWidth,
              height: newHeight,
              backgroundColor: specificPage.backgroundColor || "#ffffff",
              imageUrl: specificPage.imageUrl || ""
            }        
            });

          resolve();
        } else {
          this.pageDataMap1.set(pageId, { lines: [], sensors: [], labels: [] ,canvas:[]});
          resolve();
        }
      },
      error: (err) => {
        console.error("API failed for pageId", pageId, err);
        this.pageDataMap1.set(pageId, { lines: [], sensors: [], labels: [],canvas:[] });
        resolve(); // don’t reject, just continue
      }
    });
  });
}

private collectPageIds(node: any): number[] {
  let ids: number[] = [node.id];
  if (node.children && node.children.length > 0) {
    node.children.forEach((child: any) => {
      ids = ids.concat(this.collectPageIds(child));
    });
  }
  return ids;
}
multiSelectMode: boolean = false;
toggleMultiSelect() {
  this.multiSelectMode = !this.multiSelectMode;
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

this.socket = await this.socketService.socketConnect();

this.socket.on('latestalarmCameraPopup', (data: any) => {
  console.log("latestalarmCameraPopup:", data);
this.openCameraLive(data);
 
});


}



}
