import { Component, EventEmitter, Output,ViewChild,ElementRef, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { CameraService } from 'src/app/Service/camera.service';
import { SensorService } from 'src/app/Service/sensor.service';
import { environment } from 'src/environment/environment.prod';
import { NestedTreeControl } from '@angular/cdk/tree';
import { MatTreeNestedDataSource } from '@angular/material/tree';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
import { CountingLineDialogComponent } from '../counting-line-dialog/counting-line-dialog.component';
// Onvif camera video is delivered by the backend camera service over WebRTC.
import { OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

interface Camera {
  id: number;
  name: string;
}

interface CameraGroup {
  groupName: string;
  editing: boolean;
  items: Camera[];
  expanded:boolean
}
interface CameraView {
  viewName: string;
  cameraIds: number[];
  gridType: number; 
}

@Component({
  selector: 'app-camera-monitor',
  templateUrl: './camera-monitor.component.html',
  styleUrls: ['./camera-monitor.component.scss']
})
export class CameraMonitorComponent implements AfterViewInit,OnDestroy{
  @Output() saveClicked = new EventEmitter<any>();
  @ViewChild('canvas', { static: false }) canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('cameraImage', { static: false }) cameraImage!: ElementRef<HTMLImageElement>;
  treeControl = new NestedTreeControl<any>(node => node.children);
  treeDataSource = new MatTreeNestedDataSource<any>();
  SensorChecked:boolean=true; hasData: boolean =false;
  currentTab: string = 'Camera Monitoring';
  channels: string[] = [];
  zones: string[] = [];
  selectedChannel:string='';
  selectedZone:string='';
  isFilterVisible:boolean =false
  linkforeachcam: any;
  cameratype: string = '';  
  slider:boolean=false
  zoombtn:boolean=false
  selectedBoxIndex:number |null =null;
  showallcameras:boolean=false;
  selectedRoom=''
  selectedRoomIndex:number=0
  dataSource: any;
  allcameraname:any;
  selectedCameraName:any | null =null;
  webSockets: (WebSocket | null)[] = [];
players: any[] = [];
views: CameraView[] = [];
selectedView: CameraView | null = null;
newViewName: string = '';
editingGroup: CameraGroup | null = null;
sidebarOpen: boolean = true;
 isNvrCameraSelected :boolean = true;
cameraStreamingStatus: { [key: string]: boolean } = {};
selectedCameraId:any
  channelCount: any;
  sliderValue: number=1;
  channelId: any;
  presetValue: number | null = null;
  standaloneCameras: any;
  displayedBoxes: (number | null)[] = [];
  issingleBox:boolean=true
     gridClass:any;
     private lastLayoutByGrid: { [grid: number]: (number | null)[] } = {};
private lastMultiGrid: number | null = null;
socket:any
selectedcameraid: any;
isPopupOpen = false;
private activeCameraIds: { [key: number]: any } = {};
  constructor(private cameraservie: CameraService,private sensorservice:SensorService,
    private readonly socketService:SocketService,

    private cdr: ChangeDetectorRef,
    public dialog:MatDialog,
      @Inject(PLATFORM_ID) private platformId: Object
  ){
    this.setBoxCount(4);
  }


  ngOnInit() {
    this.getcameralist();
    this.loadCameraGroups();
    this.listView();
    this.getLiveStream();
      if (isPlatformBrowser(this.platformId)) {
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }
  }
  ngOnDestroy() {
  if (isPlatformBrowser(this.platformId)) {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }
  this.stopAllStreams();
}
  ngAfterViewInit() {
    console.log("View Initialized. Canvas:", this.canvas, "Camera Image:", this.cameraImage);
  }

  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  private handleVisibilityChange = () => {

  if (document.visibilityState === 'visible') {

    console.log("Tab active: Resyncing streams");

    Object.keys(this.activeCameraIds).forEach(boxIndex => {

      const idx = parseInt(boxIndex);
      this.refreshStream(idx);

    });


  } else {

    console.log("Tab hidden: stopping streams");

    this.stopAllStreams();

  }

};
refreshStream(boxIndex: number) {

  const cameraId = this.activeCameraIds[boxIndex];

  if (cameraId) {

    const video = this.getVideoElement(boxIndex);

    if (video) {
this.setupWebRTCPlayer(video, boxIndex, cameraId);
    }

  }

}
  getcameralist() {
  this.sensorservice.getVmsCameraList().subscribe((response: any) => {
    if (response.success) {
      console.log(response);
      const treeNodes: Array<any> = []; 
      this.standaloneCameras = [];

      response.data.forEach((device: any) => {
        if (device.type.toLowerCase() === "nvr") {
          if (device.Cameras && device.Cameras.length > 0) {
            treeNodes.push({
              name: device.name,
              type: "NVR",
              id: device.id,
              channelCount: device.channelCount,
              children: device.Cameras.map((camera:any) => ({
                ...camera, 
                type: "NVR"
              }))
            });
          }
        } else if (device.type.toLowerCase() === "camera") {
          if (device.Cameras && device.Cameras.length > 0) {
            const cam = device.Cameras[0];
            this.standaloneCameras.push({
              ...cam, 
              type: "Camera",
              name: device.name 
            });
          } else {
            console.warn(`Device ${device.name} has no Cameras array or is empty`);
          }
        }
      });

      this.treeDataSource.data = [...treeNodes];
      this.treeControl.dataNodes = this.treeDataSource.data;
   this.refreshPresetList();

      console.log("Tree Data Source:", this.treeDataSource.data);
    }
  });
}


  hasChild = (_: number, node: any) => !!node.children && node.children.length > 0;

  openCountingLineDialog(camera: any, event: Event) {
    event.stopPropagation();
    this.dialog.open(CountingLineDialogComponent, {
      width: '820px',
      data: { cameraId: camera.id, cameraName: camera.name },
      disableClose: false
    });
  }

  
selectCamera(camera: any) {
  console.log(camera)
  const existingIndex = this.displayedBoxes.findIndex(id => id === camera.id);
  
  const isChildOfNvr = !!camera?.nvrId; 

  this.isNvrCameraSelected =!!(camera?.type && String(camera.type).toLowerCase() === 'nvr');;
  console.log(this.isNvrCameraSelected)
      const boxIndex = this.displayedBoxes.findIndex((boxId) => boxId === camera.id);
    

if (existingIndex !== -1) {
  console.log(`Stopping stream for camera: ${camera.name} from box ${boxIndex}`);
  this.stopStreaming(boxIndex);
  this.displayedBoxes[boxIndex] = null;
  this.cameraStreamingStatus[camera.id] = false;
  return;
}
 if (this.selectedBoxIndex === null) {
    alert("Select a viewing pane to display the camera feed");
    return;
  }
  let target = this.selectedBoxIndex ?? this.firstEmptyPane() ?? 0;

  if (!camera.CameraPresets || camera.CameraPresets.length === 0) {
    const fullCam = this.findCameraById(camera.id);
    if (fullCam) {
      camera = { ...fullCam, ...camera };
    }
  }
  // Assign & cache
  if (this.displayedBoxes[target] !== null) {
  this.stopStreaming(target);
}
  this.displayedBoxes[target] = camera.id;
  this.selectedBoxIndex = target;
  this.selectedCameraId = camera.id;
  this.channelId = camera.channel;
  this.slider = camera.ptz;
  this.zoombtn = camera.zoom;
  this.selectedCameraName = camera;


  // Presets
  this.presetList = (camera.CameraPresets || []).map((preset: any, i: number) => ({
    number: preset.presetId || i + 1,
    title: preset.presetName || '',
    id: preset.presetId
  }));

  // Start stream + sync flags
  this.startStreaming(camera, target);
  this.syncStreamingFlags();
}

stopCameraStreaming(camera: any) {
  console.log(`Stopping all streams for camera: ${camera.name}`);

  this.displayedBoxes.forEach((boxCameraId, index) => {
    if (boxCameraId === camera.id) {
      console.log(`Stopping stream for camera: ${camera.name} in box ${index}`);
      this.stopStreaming(index);
      this.displayedBoxes[index] = null;
      this.cameraStreamingStatus[camera.id] = false;
    }
  });
}


stopStreaming(boxIndex: number) {
  console.log(`Stopping stream in box ${boxIndex}`);

  if (this.webSockets[boxIndex]) {
    this.webSockets[boxIndex]?.close();
    this.webSockets[boxIndex] = null;
  }

  const streamingCameraId = this.activeCameraIds[boxIndex];
  this.destroyPlayer(boxIndex);
  delete this.activeCameraIds[boxIndex];

  const camId = this.displayedBoxes[boxIndex];
  if (camId !== null) this.cameraStreamingStatus[camId] = false;
}


isCameraStreaming(camera: any): boolean {
  return this.cameraStreamingStatus[camera.id] || false;
}

startStreaming(camera: any, boxIndex: number) {
  if (boxIndex === null || boxIndex === undefined) {
    console.error("Box index is required for streaming.");
    return;
  }

  let payload = { cameraId: camera.id };
  this.getCameraStatus(camera.id, boxIndex); 
  this.cameraStreamingStatus[camera.id] = true;

}

getCameraStatus(cameraId: any, boxIndex: number) {
  let payload = { cameraId };
  console.log(`Getting Camera Status for Box: ${boxIndex}`);

  this.cameraservie.getcamerastatus(payload).subscribe((response: any) => {
    console.log("Camera status response:", response);

        const video = this.getVideoElement(boxIndex);
if (video) {
  this.setupWebRTCPlayer(video, boxIndex, cameraId);
} else {
  console.error(`Video element for box ${boxIndex} not found.`);
}


  });
}
stopAllStreams() {

  Object.keys(this.players).forEach(key => {

    const idx = parseInt(key);
    this.destroyPlayer(idx);

  });

}

private destroyPlayer(boxIndex: number) {
  if (this.players[boxIndex]) {
    this.players[boxIndex].destroy();
    this.players[boxIndex] = null;
  }
  const video = this.getVideoElement(boxIndex);
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
}

setupWebRTCPlayer(videoElement: HTMLVideoElement, boxIndex: number, cameraId: any) {
  // REDESIGNED: replaces the old setupHlsPlayer. Instead of requesting an
  // HLS playlist from the backend (which no longer runs that pipeline),
  // this opens a WebRTC connection DIRECTLY to the backend camera service's
  // signaling server -- the same endpoint roomview.component.ts's
  // setupWebRTCPlayer uses for the single-camera popup view.
  this.destroyPlayer(boxIndex);
  this.activeCameraIds[boxIndex] = cameraId;

  this.cameraservie.getcamerastatus({ cameraId }).subscribe((response: any) => {
    if (!response.success) {
      console.error(`Failed to get stream info for camera ${cameraId}:`, response.message);
      return;
    }

    const signalUrl = `${environment.cameraFlirUrl}?cameraId=${cameraId}`;
    const signalingWs = new WebSocket(signalUrl);
    const pc = new RTCPeerConnection({ iceServers: [] }); // local network -- no STUN/TURN needed

    pc.ontrack = (event) => {
      videoElement.srcObject = event.streams[0];
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && signalingWs.readyState === WebSocket.OPEN) {
        signalingWs.send(JSON.stringify({
          type: 'ice',
          candidate: event.candidate.candidate,
          sdpMLineIndex: event.candidate.sdpMLineIndex,
        }));
      }
    };

    signalingWs.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'status') {
        console.log(`Camera ${cameraId} (box ${boxIndex}) status: ${msg.status} - ${msg.message}`);
        if (msg.status === 'ERROR' || msg.status === 'AUTH_FAILED' || msg.status === 'CONN_FAILED') {
          console.error(`Fatal stream error for camera ${cameraId}, restarting...`);
          setTimeout(() => this.refreshStream(boxIndex), 3000);
        }
      } else if (msg.type === 'offer') {
        await pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        signalingWs.send(JSON.stringify({ type: 'answer', sdp: answer.sdp }));
      } else if (msg.type === 'ice') {
        try {
          await pc.addIceCandidate({ candidate: msg.candidate, sdpMLineIndex: msg.sdpMLineIndex });
        } catch (e) {
          console.warn('Error adding ICE candidate', e);
        }
      }
    };

    signalingWs.onerror = (error) => {
      console.error(`WebRTC signaling error for camera ${cameraId}:`, error);
    };

    // Matches the same { destroy } shape destroyPlayer()/stopAllStreams()
    // already expect from this.players[boxIndex] (see the Safari-HLS
    // fallback branch that used to live here for the same reason).
    this.players[boxIndex] = {
      destroy: () => {
        try { pc.close(); } catch (_) { /* ignore */ }
        try {
          signalingWs.onopen = signalingWs.onmessage = signalingWs.onclose = signalingWs.onerror = null;
          signalingWs.close();
        } catch (_) { /* ignore */ }
      },
    };
  }, (error) => {
    console.error(`Failed to get stream info for camera ${cameraId}:`, error);
  });

}
setupWebSocket(cameraImage: HTMLImageElement, boxIndex: number) {
  try {
    const ws = new WebSocket(environment.cameraAPIUrl);
    this.webSockets[boxIndex] = ws; // <-- store reference

    ws.onmessage = (event) => {
      this.getImageElement(boxIndex).src = `data:image/jpeg;base64,${event.data}`;
    };
    ws.onerror = (error) => console.error("WebSocket error:", error);
  } catch (err) {
    console.error("Error setting up WebSocket connection:", err);
  }
}



getImageElement(boxIndex: number): HTMLImageElement {
  return document.querySelector(`#image-${boxIndex}`) as HTMLImageElement;
}
private syncStreamingFlags() {
  const active = new Set((this.displayedBoxes.filter(x => x !== null) as number[]));
  Object.keys(this.cameraStreamingStatus).forEach(id => {
    this.cameraStreamingStatus[id] = active.has(Number(id));
  });
}

private firstEmptyPane(): number | null {
  const idx = this.displayedBoxes.findIndex(x => x === null);
  return idx === -1 ? null : idx;
}

onPaneClick(index: number) {
  this.selectedBoxIndex = index;
  const cameraId = this.displayedBoxes[index];

  if (cameraId !== null) {
    let camera = this.findCameraById(cameraId);

    if (camera) {
      if (!camera.CameraPresets || camera.CameraPresets.length === 0) {
        const fullCam = this.findCameraById(camera.id);
        if (fullCam) {
          camera = { ...fullCam, ...camera };
        }
      }

      this.selectedCameraId = camera.id;
      this.slider = camera.ptz;
      this.zoombtn = camera.zoom;
      this.channelId = camera.channel;
      this.selectedCameraName = camera;

      this.presetList = (camera.CameraPresets || []).map((preset: any, i: number) => ({
        number: preset.presetId || i + 1,
        title: preset.presetName || '',
        id: preset.presetId
      }));

      // this.onSliderChange(event);
    }
  } else {
    this.selectedCameraName = null;
    this.slider = false;
    this.zoombtn = false;
    this.presetList = []; 
  }
}

     onSliderChange(event:any){
      this.sliderValue = event.target.value
      console.log(this.sliderValue)
     }

setBoxCount(count: number) {
  const currentGrid = this.displayedBoxes.length;
  if (currentGrid > 1) {
    this.lastLayoutByGrid[currentGrid] = [...this.displayedBoxes];
    this.lastMultiGrid = currentGrid;
  }

  const old = [...this.displayedBoxes];
  old.forEach((camId, i) => {
    if (camId !== null && i >= count) this.stopStreaming(i);
  });

  this.displayedBoxes = Array(count).fill(null);
  this.issingleBox = count === 1;

  switch (count) {
    case 1: this.gridClass = 'grid-1x1'; break;
    case 4: this.gridClass = 'grid-2x2'; break;
    case 8: this.gridClass = 'grid-4x2'; break;
    case 16: this.gridClass = 'grid-4x4'; break;
    case 25: this.gridClass = 'grid-5x5'; break;
    case 36: this.gridClass = 'grid-6x6'; break;
    default: this.gridClass = 'grid-default';
  }

  const saved = this.lastLayoutByGrid[count];
  if (count > 1 && saved && saved.length) {
    this.displayedBoxes = [...saved];
  } else {
    old.forEach((camId, i) => {
      if (camId !== null && i < count) this.displayedBoxes[i] = camId;
    });
  }

  // this.displayedBoxes.forEach((camId, i) => {
  //   if (camId !== null) {
  //     const cam = this.findCameraById(camId);
  //     if (cam) this.startStreaming(cam, i);
  //   }
  // });
// Restart streams only if grid count > 1
if (count > 1) {
  this.displayedBoxes.forEach((camId, i) => {
    if (camId !== null) {
      const cam = this.findCameraById(camId);
      if (cam) this.startStreaming(cam, i);
    }
  });
}
  this.syncStreamingFlags();
}
   getCanvasElement(boxIndex: number): HTMLCanvasElement {
  return document.querySelector(`#canvas-${boxIndex}`) as HTMLCanvasElement;
}
   getVideoElement(boxIndex: number): HTMLVideoElement {
  return document.querySelector(`#video-${boxIndex}`) as HTMLVideoElement;
}
 
    findCameraById(id: number | string) {
      let allCameras = [];
    
      this.treeDataSource.data.forEach(device => {
        if (device.children) {
          allCameras.push(...device.children);
        }
      });
    
      if (this.standaloneCameras && this.standaloneCameras.length) {
        allCameras.push(...this.standaloneCameras);
      }
      if (this.cameraGroups && this.cameraGroups.length) {
    this.cameraGroups.forEach(group => {
      if (group.items && group.items.length) {
        allCameras.push(...group.items);
      }
    });
  }
    
      return allCameras.find(cam => cam.id === id);
    }
  
    
    toggleCameraStreaming(cam: any) {
      const idx = this.displayedBoxes.findIndex(id => id === cam.id);
      if (idx >= 0) {
        this.stopStreaming(idx);       
        this.displayedBoxes[idx] = null; 
        this.syncStreamingFlags();      
        return;
      }
    
      const target = this.selectedBoxIndex ?? this.firstEmptyPane() ?? 0;
      const oldCamId = this.displayedBoxes[target];
      if (oldCamId !== null) {
        this.stopStreaming(target);
        this.displayedBoxes[target] = null;
      }
      this.displayedBoxes[target] = cam.id;
      this.startStreaming(cam, target);
      this.syncStreamingFlags();
    }
    
     isCameraAssigned(index: number): boolean {
      return this.displayedBoxes[index] && this.selectedCameraName; 
    }
    cameracontrol(code:string='defaultCode'){
      let payload={
        cameraId:this.selectedCameraId,
        arg1: ['LeftUp', 'RightUp', 'LeftDown', 'RightDown'].includes(code) ? this.sliderValue : 0,
        arg2:code === 'GotoPreset' ? this.presetValue : this.sliderValue,
        arg3:0,
        channel: this.channelId,
        action:'start',
        code:code 
      }
  this.sendPayload(payload)
  if(code!=='GotoPreset'){
    setTimeout(()=>{
      const stopPayload = { ...payload, action: 'stop' }; 
      this.sendPayload(stopPayload);
    },1000)
      }
  }
  
  
    sendPayload(payload:any){
      console.log(payload)
      this.cameraservie.getcameracontrol(payload).subscribe((response:any)=>{
        console.log(response);
      })
    }
    grid36Cells = Array.from({ length: 36 }, (_, index) => ({
      x: (index % 6) * 4, 
      y: Math.floor(index / 6) * 4
    }));
    grid25Cells = Array.from({ length: 25 }, (_, index) => ({
      x: (index % 5) * 4, // 3 (width) + 1 (gap)
      y: Math.floor(index / 5) * 4
    }));
    
    toggleSingleView(index: number) {
      if (this.displayedBoxes.length === 1 && this.lastMultiGrid) {
        this.setBoxCount(this.lastMultiGrid);
        return;
      }
    
      if (this.displayedBoxes.length > 1) {
        this.lastLayoutByGrid[this.displayedBoxes.length] = [...this.displayedBoxes];
        this.lastMultiGrid = this.displayedBoxes.length;
      }
    
      const camId = this.displayedBoxes[index];
      if (camId !== null) {
        const cam = this.findCameraById(camId);
        if (cam) {
          this.displayedBoxes.forEach((id, i) => id !== null && this.stopStreaming(i));
    
          this.setBoxCount(1);
          this.displayedBoxes[0] = camId;
          this.selectedBoxIndex = 0;
          this.startStreaming(cam, 0);
          this.syncStreamingFlags();
        }
      }
    }   

 
    presetList = [
      { number: 1, title: 'Preset1' },
      { number: 2, title: 'Preset2' }
    ];
    
    addPreset() {
      const nextNumber = this.presetList.length > 0
        ? Math.max(...this.presetList.map(p => p.number)) + 1
        : 1;
      this.presetList.push({ number: nextNumber, title: '' });
    }
    
    savePreset(preset: any) {
      console.log('Saving preset:', preset);
      let payload={
        presetName:preset.title,
        cameraId:this.selectedCameraId,
        action:"setPreset"
      }
      this.cameraservie.addPreset(payload).subscribe((Response:any)=>{
this.setResponseStatusMessage(Response);
this.reloadPresets();
      },
      (error) => {
        this.dialog.open(FailurestatusComponent, {
          width: '30%',
          data: {
            flag: true,
            msg: error.message || 'Failed to save preset. Please try again.'
          },
          disableClose: true
        });
      })
    }
    deletePreset(i:any){
      const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
        data: {
          msg: 'Are you sure you want to delete this preset?',
          heading:'Delete Preset'
        },
        width: '30%',
        disableClose: true
      });
      deletedialogref.componentInstance.confirmClicked.subscribe(response => {
        if (response) {
          this.removePreset(i);
this.reloadPresets();
    }
      });
    }
    removePreset(i: any) {
     
      console.log(i)
      let payload={
        action:'deletePreset',
        cameraId:this.selectedCameraId,
        presetId:i.id

      }
      this.cameraservie.deletePreset(payload).subscribe((Response:any)=>{
        this.setResponseStatusMessage(Response)
              },
              (error) => {
                this.dialog.open(FailurestatusComponent, {
                  width: '30%',
                  data: {
                    flag: true,
                    msg: error.message || 'Failed to delete preset. Please try again.'
                  },
                  disableClose: true
                });
              })

    }
   
    refreshPresetList() {
  let camera = this.findCameraById(this.selectedCameraId);
   if (camera && (!camera.CameraPresets || camera.CameraPresets.length === 0)) {
    const fullCam = this.findCameraById(camera.id);
    if (fullCam) {
      camera = { ...fullCam, ...camera };
    }
  }
  if (camera) {
    this.presetList = (camera.CameraPresets || []).map((preset: any, i: number) => ({
      number: preset.presetId || i + 1,
      title: preset.presetName || '',
      id: preset.presetId
    }));
    console.log('Updated preset list:', this.presetList);
  }

}

    setResponseStatusMessage(response:any){
      if(response.success){
        this.dialog.open(SuccessstatusComponent,{
          width:'25%',
          data: {
            flag: true,
            msg: response.message
          },
          disableClose: true
        });
        this.delay();
        this.getcameralist();
        setTimeout(() => this.refreshPresetList(), 1000); 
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
      async delay() {
        await new Promise(resolve => setTimeout(resolve, 1500));
        this.dialog.closeAll();
      }
    selectedTreeItems: any[] = [];

    toggleSelection(node: any): void {
      const index = this.selectedTreeItems.findIndex(item => item.id === node.id);
      if (index > -1) {
        this.selectedTreeItems.splice(index, 1);
        if (this.editingGroup) {
          this.editingGroup.items = this.editingGroup.items.filter(item => item.id !== node.id);
        }
      } else {
        this.selectedTreeItems.push(node);
        if (this.editingGroup) {
          const alreadyExists = this.editingGroup.items.some(item => item.id === node.id);
          if (!alreadyExists) {
            this.editingGroup.items.push(node);
          }
        }
      }
    }
    
    
    isSelected(node: any): boolean {
      if (this.editingGroup) {
        return this.editingGroup.items.some(item => item.id === node.id);
      } else {
        return this.selectedTreeItems.some(item => item.id === node.id);
      }
    }
    
    newGroupName: string = '';
    cameraGroups: CameraGroup[] = [];
    allCameras: Camera[] = [];
    

createGroupFromSelection(): void {
  if (this.selectedTreeItems.length === 0) {
    alert("Please select at least one camera to create a group.");
    return;
  }
  if (!this.newGroupName) {
    alert("Please enter a group name.");
    return;
  }
  // this.cameraGroups.push({
  //   groupName: this.newGroupName,
  //   items: [...this.selectedTreeItems],
  //   editing: false,
  //   expanded: false
  // });
  let payload={
    groupName: this.newGroupName,
    cameraId: this.selectedTreeItems.map(item => item.id)
  }
console.log(payload)
 
  this.cameraservie.createGroup(payload).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
this.getcameralist();
this.loadCameraGroups();
 this.newGroupName = '';
  this.selectedTreeItems = [];
  },
  (error) => {
    this.dialog.open(FailurestatusComponent, {
      width: '30%',
      data: {
        flag: true,
        msg: error.message 
      },
      disableClose: true
    });
    
  })
}
loadCameraGroups(): void {
  this.cameraservie.listGroups().subscribe(
    (response: any) => {
      if (response.success) {
        this.cameraGroups = response.data
          .filter((group: any) => group.Cameras && group.Cameras.length > 0) 
          .map((group: any) => ({
            groupName: group.name,
            editing: false,
            groupId: group.id,
            expanded: false,
            items: group.Cameras.map((cam: any) => {
              const fullCam = this.findCameraById(cam.id);
              return {
                ...cam,              
                ...(fullCam || {}),  
                type: "Camera"
              };
            })
        
          }));
       
        console.log("Loaded camera groups:", this.cameraGroups);
      }
    },
    (error) => {
      console.error('Failed to load camera groups:', error);
    }
  );
}

toggleGroupEdit(group: any): void {
  if (group.editing) {
    this.editingGroup = null; 
  } else {
    this.editingGroup = group; 
  }
  group.editing = !group.editing;
}

deleteGroup(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this Group?',
      heading:'Delete Group'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDeleteGroup(i);
        this.selectedTreeItems = [];   
          this.loadCameraGroups();
          this.getcameralist();

}
  });
}

onDeleteGroup(element:any){
  let payload = { groupId: element.groupId };
      this.cameraservie.deleteGroup(payload).subscribe(
        (response: any) => {
          this.setResponseStatusMessage(response);
          this.loadCameraGroups();
        },
        (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg: error.message 
            },
            disableClose: true
          });
        }
      );
    }
  
  


toggleCameraInGroup(group: CameraGroup, camera: Camera, checked: boolean): void {
  if (checked) {
    group.items.push(camera);
  } else {
    group.items = group.items.filter(c => c.id !== camera.id);
  }
}
isCameraInGroup(group: any, camera: any): boolean {
  return group.items?.some((item: any) => item.id === camera.id);
}

toggleGroupExpansion(group: any): void {
  group.expanded = !group.expanded;
}

onCameraCheckboxChange(event: any, group: any, camera: any): void {
  const checked = event.checked;

  if (checked) {
    const alreadyInGroup = group.items.some((item: any) => item.id === camera.id);
    if (!alreadyInGroup) {
      group.items.push(camera);
    }
  } else {
    group.items = group.items.filter((item: any) => item.id !== camera.id);
  }
}
saveEditedGroup(group: any): void {
  const payload = {
    groupId: group.groupId, 
    groupName: group.groupName,
    cameraId: group.items.map((camera: any) => camera.id)
  };

  this.cameraservie.editGroup(payload).subscribe(
    (response: any) => {
      this.setResponseStatusMessage(response);
      group.editing = false;
      this.loadCameraGroups(); 
      this.getcameralist();

    },
    (error) => {
      this.dialog.open(FailurestatusComponent, {
        width: '30%',
        data: {
          flag: true,
          msg: error.message || 'Failed to update group'
        },
        disableClose: true
      });
    }
  );
}


saveCurrentView(): void {
  if (!this.newViewName || this.displayedBoxes.every(box => box === null)) {
    alert('Please provide a view name and select at least one camera.');
    return;
  }

const cameraId = [...this.displayedBoxes]; 
 
  const payload = {
    viewName: this.newViewName,
    gridView: this.displayedBoxes.length,
    cameraId
  };
this.cameraservie.createView(payload).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
this.listView();
this.getcameralist();

},
(error) => {
  this.dialog.open(FailurestatusComponent, {
    width: '30%',
    data: {
      flag: true,
      msg: error.message 
    },
    disableClose: true
  });
}
)
  this.newViewName = '';
}
listView(){
  this.cameraservie.listView().subscribe((response:any)=>{
    if (response.success && response.data) {
      this.views = response.data.map((view: any) => ({
        id: view.id,
          viewName: view.name,
          gridType: view.gridView,
          cameraIds: view.cameraOrder
      }));
    }
  })
}

loadView(view: any): void {
  this.displayedBoxes.forEach((cameraId, index) => {
    if (cameraId !== null) {
      this.stopStreaming(index);
      this.cameraStreamingStatus[cameraId] = false;
    }
  });
  this.syncStreamingFlags();

  this.setBoxCount(view.gridType || view.cameraIds.length);

  view.cameraIds.forEach((cameraId: number | null, index: number) => {
    if (cameraId !== null) {
      let camera = this.findCameraById(cameraId);

      if (camera) {
        if (!camera.CameraPresets || camera.CameraPresets.length === 0) {
          const fullCam = this.findCameraById(camera.id);
          if (fullCam) {
            camera = { ...fullCam, ...camera };
          }
        }

        this.displayedBoxes[index] = camera.id;
        this.selectedBoxIndex = index;
        this.selectedCameraId = camera.id;
        this.selectedCameraName = camera;
        this.channelId = camera.channel;
        this.slider = camera.ptz;
        this.zoombtn = camera.zoom;

        this.presetList = (camera.CameraPresets || []).map((preset: any, i: number) => ({
          number: preset.presetId || i + 1,
          title: preset.presetName || '',
          id: preset.presetId
        }));

        this.startStreaming(camera, index);
        this.cameraStreamingStatus[camera.id] = true;
      }
    } else {
      this.displayedBoxes[index] = null;
    }
  });

  this.selectedView = view;
}

deleteView(i:any){
  const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
    data: {
      msg: 'Are you sure you want to delete this View?',
      heading:'Delete View'
    },
    width: '30%',
    disableClose: true
  });
  deletedialogref.componentInstance.confirmClicked.subscribe(response => {
    if (response) {
      this.onDeleteView(i);
      this.getcameralist();
    }
  });
}

onDeleteView(element:any){
      let payload = { viewId: element.id };
this.cameraservie.deleteView(payload).subscribe(
        (response: any) => {
          this.setResponseStatusMessage(response);
          this.listView();
          this.getcameralist();
          this.displayedBoxes.forEach((cameraId, index) => {
            if (cameraId !== null) {
              this.stopStreaming(index);
              this.displayedBoxes[index] = null;
              this.cameraStreamingStatus[cameraId] = false;
            }
          });
          this.syncStreamingFlags();
        },
        (error) => {
          this.dialog.open(FailurestatusComponent, {
            width: '30%',
            data: {
              flag: true,
              msg: error.message 
            },
            disableClose: true
          });
        }
      );
    }

onSingleViewIconClick() {
  if (this.selectedBoxIndex !== null) {
    this.toggleSingleView(this.selectedBoxIndex);
  } else {
    alert("Please select a camera pane first.");
  }
}

onSyncPreset(){
  this.cameraservie.syncPresets({id:this.selectedCameraId}).subscribe((response:any)=>{
    if(response.success){
this.reloadPresets();

    }
  })
}
private reloadPresets() {
  this.getcameralist(); 

  setTimeout(() => {
    if (!this.selectedCameraId) return;

    const camera = this.findCameraById(this.selectedCameraId);
    if (camera) {
      this.presetList = (camera.CameraPresets || []).map((preset: any, i: number) => ({
        number: preset.presetId || i + 1,
        title: preset.presetName || '',
        id: preset.presetId
      }));
      console.log("Preset list reloaded:", this.presetList);
    }
  }, 500); 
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

this.socket.on('latestlatestalarmCameraPopup', (data: any) => {
  console.log("latestlatestalarmCameraPopup:", data);
this.openCameraLive(data);
 
});


}



}
 