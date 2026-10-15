import { ChangeDetectorRef, Component, ElementRef, Inject, ViewChild } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CameraService } from 'src/app/Service/camera.service';
import { environment } from 'src/environment/environment.prod';

// Onvif camera video now uses the backend camera service over WebRTC.
// The backend owns the GStreamer/NVDEC/NVENC media pipeline and signaling.
// The 'Api' (thermal/FLIR) path below is unrelated to RTSP video.

@Component({
  selector: 'app-roomview',
  templateUrl: './roomview.component.html',
  styleUrls: ['./roomview.component.scss']
})
export class RoomviewComponent {
  cameraId: any;
  loading: boolean = true;
  @ViewChild('videoElement', { static: false }) videoElement!: ElementRef<HTMLVideoElement>;
  @ViewChild('cameraImage', { static: false }) cameraImage!: ElementRef<HTMLImageElement>;
  dialog: any;

  isMinimized = false;
  private pc: RTCPeerConnection | null = null;
  private signalingWs: WebSocket | null = null; // WebRTC signaling channel (distinct from the 'Api' path's `ws` below)
  private ws: WebSocket | null = null;           // used only by the unrelated 'Api'/thermal path

  constructor(@Inject(MAT_DIALOG_DATA) public data: any,
  private readonly cd: ChangeDetectorRef,public cameraservice: CameraService) {
    this.cameraId = data.cameraId;
    console.log('Received Camera ID:', this.cameraId);
  }

  ngOnInit() {
    this.getcamerastatus();
  }

  toggleMinimize() {
  this.isMinimized = !this.isMinimized;

  if (this.isMinimized) {
    this.pauseOrDestroyStream();
  } else {
    this.cd.detectChanges();

    setTimeout(() => {
      if (this.cameratype === 'Onvif') {
        if (this.videoElement && this.videoElement.nativeElement) {
          this.videoElement.nativeElement.style.display = 'block';
          this.setupWebRTCPlayer(this.videoElement.nativeElement, this.cameraId);
        } else {
          this.getcamerastatus();
        }
      } else if (this.cameratype === 'Api') {
        if (this.cameraImage && this.cameraImage.nativeElement) {
          this.cameraImage.nativeElement.style.display = 'block';
          this.setupWebSocket(this.cameraImage.nativeElement);
        } else {
          this.getcamerastatus();
        }
      } else {
        this.getcamerastatus();
      }
    }, 80);
  }
}
 private pauseOrDestroyStream() {
    if (this.pc) {
      try {
        this.pc.close();
      } catch (err) {
        console.warn('Error closing WebRTC connection', err);
      }
      this.pc = null;
    }

    if (this.signalingWs) {
      try {
        this.signalingWs.onopen = this.signalingWs.onmessage = this.signalingWs.onclose = this.signalingWs.onerror = null;
        this.signalingWs.close();
      } catch (err) {
        console.warn('Error closing WebRTC signaling connection', err);
      }
      this.signalingWs = null;
    }

    if (this.ws) {
      try {
        this.ws.onopen = this.ws.onmessage = this.ws.onclose = this.ws.onerror = null;
        this.ws.close();
      } catch (err) {
        console.warn('Error closing websocket', err);
      }
      this.ws = null;
    }
  }
  linkforeachcam: any;


  cameratype:any
  getcamerastatus() {
    let payload = { cameraId: this.cameraId };
    this.loading = true;
    this.cameraservice.getcamerastatus(payload).subscribe((response: any) => {
      console.log('Camera status response:', response);
      if (response.success === true) {
        this.linkforeachcam = response.data;
        this.cameratype= response.Type
        this.loading = false;
           console.log(this.cameratype);

        if (response.Type == 'Onvif') {
          this.videoElement.nativeElement.style.display = 'block';
          this.setupWebRTCPlayer(this.videoElement.nativeElement, this.cameraId);
        } else if (response.Type == 'Api') {
          this.cameraImage.nativeElement.style.display = 'block';
          this.setupWebSocket(this.cameraImage.nativeElement);
        }
      } else {
        this.displayError('An error occurred: response was not successful.');
      }
    }, error => {
      console.error('Error fetching camera status:', error);
      this.displayError('Camera not available now.');
    });
  }

  /**
   * Opens a WebRTC connection directly to the backend camera service's
   * signaling server for this camera and plays the resulting stream in
   * the given <video> element.
   */
  setupWebRTCPlayer(videoElement: HTMLVideoElement, cameraId: any) {
    try {
      const signalUrl = `${environment.cameraFlirUrl}?cameraId=${cameraId}`;
      console.log('WebRTC signaling URL:', signalUrl);

      this.signalingWs = new WebSocket(signalUrl);
      this.pc = new RTCPeerConnection({ iceServers: [] }); // local network -- no STUN/TURN needed

      this.pc.ontrack = (event) => {
        videoElement.srcObject = event.streams[0];
      };

      this.pc.onicecandidate = (event) => {
        if (event.candidate && this.signalingWs && this.signalingWs.readyState === WebSocket.OPEN) {
          this.signalingWs.send(JSON.stringify({
            type: 'ice',
            candidate: event.candidate.candidate,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
          }));
        }
      };

      this.signalingWs.onmessage = async (event) => {
        const msg = JSON.parse(event.data);

        if (msg.type === 'status') {
          console.log(`Camera ${cameraId} status: ${msg.status} - ${msg.message}`);
          if (msg.status === 'AUTH_FAILED' || msg.status === 'CONN_FAILED' || msg.status === 'ERROR') {
            this.displayError(msg.message);
          }
        } else if (msg.type === 'offer') {
          await this.pc!.setRemoteDescription({ type: 'offer', sdp: msg.sdp });
          const answer = await this.pc!.createAnswer();
          await this.pc!.setLocalDescription(answer);
          this.signalingWs!.send(JSON.stringify({ type: 'answer', sdp: answer.sdp }));
        } else if (msg.type === 'ice') {
          try {
            await this.pc!.addIceCandidate({
              candidate: msg.candidate,
              sdpMLineIndex: msg.sdpMLineIndex,
            });
          } catch (e) {
            console.warn('Error adding ICE candidate', e);
          }
        }
      };

      this.signalingWs.onerror = (error) => {
        console.error('WebRTC signaling error:', error);
      };
    } catch (err) {
      console.error('Error setting up WebRTC player:', err);
    }
  }

  // UNRELATED to RTSP/WebRTC video -- 'Api' type cameras (thermal/FLIR)
  // push base64 JPEG frames over a plain WebSocket. Left untouched.
  setupWebSocket(cameraImage: HTMLImageElement) {
    console.log("Inside Socket");

    try {
      const ws = new WebSocket(environment.cameraAPIUrl);

      ws.onopen = () => {
        console.log('Connected to WebSocket server');
      };

      ws.onmessage = (event) => {
        if (cameraImage) {
          console.log(cameraImage);
          const imageData = event.data;
          cameraImage.src = `data:image/jpeg;base64,${imageData}`;
        }
      };

      ws.onclose = () => {
        console.log('Disconnected from WebSocket server');
      };

      ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        this.displayError('An error occurred with the WebSocket connection.');
      };
    } catch (err) {
      console.error('Error setting up WebSocket connection:', err);
      this.displayError('An error occurred while setting up the WebSocket connection.');
    }
  }

  displayError(message: string) {
    const cameraLiveFeed = document.querySelector('.camera-live-feed');
    const errorMessage = document.createElement('div');
    errorMessage.style.color = 'red';
    errorMessage.textContent = message;
    cameraLiveFeed!.appendChild(errorMessage);
    this.loading = false;
  }

}
