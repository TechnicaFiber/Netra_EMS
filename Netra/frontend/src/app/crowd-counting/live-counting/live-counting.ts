import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Subscription, firstValueFrom } from 'rxjs';
import { environment } from 'src/environment/environment';
import { SocketService } from '../../Service/socket.service';
import { CrowdCamera, CrowdRoom, CrowdCountingConfigService } from '../crowd-counting.service';

interface LiveCamera extends CrowdCamera {
  in: number;
  out: number;
  occupancy: number;
  active: boolean;
}

interface LiveRoom {
  name: string;
  roomId: string;
  cameras: LiveCamera[];
  totalIn: number;
  totalOut: number;
  totalOccupancy: number;
  base: number; // people already in the room when its occupancy was set (Add Room & Camera page)
  baseSet: boolean; // true once an occupancy has been set for this room (shown beside Room Total)
}

// What the NETRA backend sends (socket.io event "crowdState", and GET /crowd-counting/state):
// the numbers the AI program reports for every camera, keyed by the camera's IP. The rooms are NETRA's:
// each camera of a room below is matched to its numbers by its IP (Camera details).
interface AiVideoState {
  type?: string;
  ai_connected?: boolean; // false while the AI program is not connected / silent: every camera shows inactive
  room_base?: { [roomId: string]: number }; // starting occupancy per room (Set Occupancy)
  cameras: {
    [cameraIp: string]: {
      camera_ip: string; // e.g. "192.168.1.22"
      name: string;
      active: boolean;
      in: number;
      out: number;
      occupancy: number;
    };
  };
}

@Component({
  selector: 'app-crowd-live-counting',
  templateUrl: './live-counting.html',
  styleUrls: ['./live-counting.scss'],
})
export class LiveCountingComponent implements OnInit, OnDestroy {
  currentTab = 'Crowd Counting';
  sidebarOpen = true;

  rooms: LiveRoom[] = [];
  socketUp = false; // browser <-> NETRA backend
  aiUp = false; // NETRA backend <-> AI program
  get isConnected(): boolean {
    return this.socketUp && this.aiUp;
  }
  resetting = false;
  resetError = '';

  private liveSocket: any = null;
  private lastState: AiVideoState | null = null;
  private configSub?: Subscription;

  private readonly onCrowdState = (msg: AiVideoState) => this.applyState(msg);
  private readonly onSocketConnect = () => {
    this.socketUp = true;
    this.fetchState();
  };
  private readonly onSocketDisconnect = () => {
    this.socketUp = false;
  };

  constructor(
    private readonly configService: CrowdCountingConfigService,
    private readonly http: HttpClient,
    private readonly socketService: SocketService
  ) {}

  ngOnInit(): void {
    // The room list is fetched only once when the app starts (maybe before login, or while the
    // backend was down), so ask again every time this page opens.
    this.configService.reload();
    this.configSub = this.configService.rooms$.subscribe((configuredRooms) => {
      this.rooms = this.buildLiveRooms(configuredRooms);
      if (this.lastState) this.applyState(this.lastState); // no flash of zeros while the list reloads
    });
    this.startLive();
  }

  ngOnDestroy(): void {
    this.configSub?.unsubscribe();
    this.liveSocket?.off('crowdState', this.onCrowdState);
    this.liveSocket?.off('connect', this.onSocketConnect);
    this.liveSocket?.off('disconnect', this.onSocketDisconnect);
  }

  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }

  // "Reset Count" button: asks the NETRA backend (which keeps the counts) to zero every
  // camera's IN / OUT / occupancy. The zeroed state also comes back over the socket; the
  // local zeroing below just makes the table respond instantly.
  async resetCounts(): Promise<void> {
    if (this.resetting) return;
    if (!window.confirm('Reset IN / OUT / Occupancy to 0 for all rooms and cameras?')) return;

    this.resetting = true;
    this.resetError = '';
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/crowd-counting/reset-counts`, {}));
      for (const room of this.rooms) {
        for (const camera of room.cameras) {
          camera.in = 0;
          camera.out = 0;
          camera.occupancy = 0;
        }
        room.totalIn = 0;
        room.totalOut = 0;
        room.base = 0;
        room.baseSet = false;
        room.totalOccupancy = 0;
      }
    } catch (e) {
      this.resetError = 'Could not reset counts -- is the backend running?';
    } finally {
      this.resetting = false;
    }
  }

  private buildLiveRooms(configuredRooms: CrowdRoom[]): LiveRoom[] {
    return configuredRooms.map((room) => ({
      name: room.name,
      roomId: room.roomId,
      totalIn: 0,
      totalOut: 0,
      totalOccupancy: 0,
      base: 0,
      baseSet: false,
      cameras: room.cameras.map((cam) => ({ ...cam, in: 0, out: 0, occupancy: 0, active: false })),
    }));
  }

  // Live numbers: the backend pushes "crowdState" over the same socket.io connection the other
  // pages use; GET /crowd-counting/state gives the current numbers right away (and again after a reconnect).
  private startLive() {
    this.liveSocket = this.socketService.socketConnect();
    if (!this.liveSocket) return;
    this.socketUp = !!this.liveSocket.connected;
    this.liveSocket.on('crowdState', this.onCrowdState);
    this.liveSocket.on('connect', this.onSocketConnect);
    this.liveSocket.on('disconnect', this.onSocketDisconnect);
    this.fetchState();
  }

  private fetchState() {
    this.http.get<AiVideoState>(`${environment.apiUrl}/crowd-counting/state`).subscribe({
      next: (state) => this.applyState(state),
      error: () => {
        // not logged in yet / backend busy: the next pushed state fills the page
      },
    });
  }

  // Only shows cameras that were configured on the Add Room & Camera page; the numbers of a camera
  // are looked up by its IP. A camera the AI program does not know shows 0 and inactive.
  private applyState(msg: AiVideoState) {
    this.lastState = msg;
    this.aiUp = msg.ai_connected !== false;
    const incoming = msg.cameras || {};
    for (const room of this.rooms) {
      room.baseSet = !!msg.room_base && room.roomId in msg.room_base;
      room.base = (msg.room_base && msg.room_base[room.roomId]) || 0;

      for (const camera of room.cameras) {
        const match = camera.ip ? incoming[String(camera.ip).trim()] : undefined;
        camera.in = match ? match.in : 0;
        camera.out = match ? match.out : 0;
        camera.occupancy = match ? match.occupancy : 0;
        camera.active = match ? match.active : false;
      }

      room.totalIn = room.cameras.reduce((sum, c) => sum + (c.in || 0), 0);
      room.totalOut = room.cameras.reduce((sum, c) => sum + (c.out || 0), 0);
      // Room total = people already inside when it was set + all IN - all OUT of the room's
      // cameras (never below 0). Summing each camera's own occupancy would be wrong for a room
      // with several doors: someone entering at one camera and leaving at another would still
      // count as inside.
      room.totalOccupancy = Math.max(0, room.base + room.totalIn - room.totalOut);
    }
  }
}
