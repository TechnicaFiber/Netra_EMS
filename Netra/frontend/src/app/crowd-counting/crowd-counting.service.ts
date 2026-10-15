import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, firstValueFrom } from 'rxjs';
import { environment } from 'src/environment/environment';

export interface CrowdCamera {
  linkId: number;   // CrowdRoomCamera row id -- needed to remove this assignment
  cameraId: number; // Netra Camera.id -- the actual registered camera (see room_config.hpp)
  name: string;
  ip: string | null;
  port: number | null; // CameraDetails.port -- the ONVIF/HTTP management port, NOT the RTSP port. Display only.
  // The real resolved "host:port" video-cpp/ai-service actually key this
  // camera's live state by (see SocketBatchResultSink's camera_ip and
  // extractRtspHostPort() in crowdCountingRoute.js). live-counting.ts must
  // match against THIS, never ip:port, or every camera shows permanently
  // inactive.
  rtspHostPort: string | null;
}

export interface CrowdRoom {
  id: number;       // CrowdRoom row id (backend PK)
  name: string;
  // Must match the room_id key ai-service/video-cpp actually use -- see
  // GET /internal/rooms in internalRoute.js, which is what hands this
  // config to video-cpp (replacing a hand-edited rooms.json).
  roomId: string;
  cameraCount: 1 | 2 | 3 | 4; // UI-only cap on how many cameras this room can hold; not persisted
  cameras: CrowdCamera[];
}

export interface AvailableCamera {
  id: number;
  name: string;
  ip: string | null;
  port: number | null;
}

@Injectable({ providedIn: 'root' })
export class CrowdCountingConfigService {
  private readonly roomsSubject = new BehaviorSubject<CrowdRoom[]>([]);
  readonly rooms$ = this.roomsSubject.asObservable();

  constructor(private readonly http: HttpClient) {
    this.reload();
  }

  getRooms(): CrowdRoom[] {
    return this.roomsSubject.value;
  }

  async reload(): Promise<void> {
    try {
      const res: any = await firstValueFrom(
        this.http.post(`${environment.apiUrl}/crowd-counting/room/list`, {})
      );
      const rooms: CrowdRoom[] = (res.rooms || []).map((r: any) => {
        const cameras: CrowdCamera[] = (r.roomCameras || [])
          .slice()
          .sort((a: any, b: any) => a.displayIndex - b.displayIndex)
          .map((rc: any) => ({
            linkId: rc.id,
            cameraId: rc.cameraId,
            name: rc.Camera ? rc.Camera.name : `Camera ${rc.cameraId}`,
            ip: rc.Camera && rc.Camera.CameraDetail ? rc.Camera.CameraDetail.ip : null,
            port: rc.Camera && rc.Camera.CameraDetail ? rc.Camera.CameraDetail.port : null,
            rtspHostPort: rc.rtspHostPort || null,
          }));
        return {
          id: r.id,
          name: r.name,
          roomId: r.roomId,
          cameraCount: Math.max(1, Math.min(4, cameras.length || 2)) as 1 | 2 | 3 | 4,
          cameras,
        };
      });
      this.roomsSubject.next(rooms);
    } catch (err: any) {
      // A transient backend hiccup shouldn't wipe what's already showing --
      // leave the existing in-memory state as-is. If nothing has been loaded yet (backend still
      // starting), try again in 5 s; a 401 (not logged in) is not retried, the login page handles it.
      if (err?.status !== 401 && this.roomsSubject.value.length === 0) {
        setTimeout(() => this.reload(), 5000);
      }
    }
  }

  async listAvailableCameras(): Promise<AvailableCamera[]> {
    const res: any = await firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/camera/list`, {})
    );
    return res.cameras || [];
  }

  createRoom(name: string, roomId: string) {
    return firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/room/create`, { name, roomId })
    );
  }

  updateRoom(id: number, name: string) {
    return firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/room/update`, { id, name })
    );
  }

  removeRoom(id: number) {
    return firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/room/remove`, { id })
    );
  }

  addCameraToRoom(crowdRoomId: number, cameraId: number, displayIndex: number) {
    return firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/room/camera/add`, {
        crowdRoomId,
        cameraId,
        displayIndex,
      })
    );
  }

  removeCameraFromRoom(linkId: number) {
    return firstValueFrom(
      this.http.post(`${environment.apiUrl}/crowd-counting/room/camera/remove`, { id: linkId })
    );
  }
}
