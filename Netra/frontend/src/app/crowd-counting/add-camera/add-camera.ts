import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environment/environment';
import {
  AvailableCamera,
  CrowdCamera,
  CrowdRoom,
  CrowdCountingConfigService,
  ROOM_CAMERA_CHOICES,
  RoomCameraCount,
} from '../crowd-counting.service';

// Page-local UI state on top of the shared CrowdRoom shape -- editingIndex/
// draftCameraId never get sent anywhere as-is; saveCameraDraft() reads
// draftCameraId to call the backend directly (each action here persists
// immediately, there's no separate "Save Room" batch-write step anymore).
interface RoomFormState extends CrowdRoom {
  editingIndex: number | null; // null = no form open, -1 = adding new, >=0 = editing that camera
  draftCameraId: number | null;
  savingName: boolean;
  // "Set Occupancy": how many people are already inside the room right now.
  occupancyDraft: number | null;
  settingOccupancy: boolean;
  occupancyMsg: string;
  occupancyMsgIsError: boolean;
}

interface CalibPoint {
  x: number; // normalized 0-1, relative to the snapshot image's own box
  y: number;
}

@Component({
  selector: 'app-crowd-add-camera',
  templateUrl: './add-camera.html',
  styleUrls: ['./add-camera.scss'],
})
export class AddCameraComponent implements OnInit {
  currentTab = 'Crowd Counting';
  sidebarOpen = true;

  rooms: RoomFormState[] = [];
  readonly cameraChoices = ROOM_CAMERA_CHOICES;
  availableCameras: AvailableCamera[] = [];
  loadError: string | null = null;

  // Line calibration overlay state -- see openLineCalibration() below.
  calibrating: CrowdCamera | null = null;
  calibLoading = false;
  calibError: string | null = null;
  snapshotUrl: string | null = null;
  calibPoints: CalibPoint[] = [];
  calibInvert = false;
  // The line already saved for the camera being configured (shown until a new line is started).
  savedLine: { p1: CalibPoint; p2: CalibPoint; invert: boolean } | null = null;

  constructor(private readonly configService: CrowdCountingConfigService, private readonly http: HttpClient) {}

  // room_id -> occupancy currently set (kept by the NETRA backend; shown as the faded value
  // in each room's occupancy box). A room that has none set is not in here.
  currentOccupancy: { [roomId: string]: number } = {};

  async ngOnInit(): Promise<void> {
    void this.loadCurrentOccupancy();
    await this.configService.reload();
    this.rooms = this.toFormState(this.configService.getRooms());

    try {
      this.availableCameras = await this.configService.listAvailableCameras();
    } catch {
      this.loadError = 'Could not load the camera list -- check the backend is reachable.';
    }
  }

  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }

  // Cameras already assigned to ANY room (including this one, while not
  // editing) shouldn't be pickable again -- a camera can only belong to one
  // crowd-counting room at a time.
  unassignedCameras(currentRoom: RoomFormState): AvailableCamera[] {
    const assignedIds = new Set(
      this.rooms.flatMap((r) => r.cameras.map((c) => c.cameraId))
    );
    return this.availableCameras.filter(
      (cam) => !assignedIds.has(cam.id) || (currentRoom.draftCameraId === cam.id)
    );
  }

  async addRoom() {
    if (this.rooms.length >= 15) return;
    const index = this.rooms.length;
    const roomId = `room${index + 1}`;
    const name = `Room ${index + 1}`;
    try {
      const res: any = await this.configService.createRoom(name, roomId);
      this.rooms.push({
        id: res.room.id,
        name,
        roomId,
        cameraCount: (Number(res.room?.maxCameras) || 4) as RoomCameraCount,
        cameras: [],
        editingIndex: null,
        draftCameraId: null,
        savingName: false,
        occupancyDraft: null,
        settingOccupancy: false,
        occupancyMsg: '',
        occupancyMsgIsError: false,
      });
    } catch {
      this.loadError = 'Could not create the room -- check the backend is reachable.';
    }
  }

  async removeRoom(index: number) {
    const room = this.rooms[index];
    try {
      await this.configService.removeRoom(room.id);
      this.rooms.splice(index, 1);
    } catch {
      this.loadError = 'Could not remove the room -- check the backend is reachable.';
    }
  }

  // The chosen "Number of Cameras" is saved in the backend right away, so it stays as chosen
  // after adding cameras or reloading the page (before, it fell back to the number of cameras added).
  async onCameraCountChange(room: RoomFormState) {
    let n = Number(room.cameraCount);
    if (n < room.cameras.length) n = room.cameras.length;   // not below the cameras already in the room
    room.cameraCount = n as RoomCameraCount;
    try {
      await this.configService.updateRoomCameraCount(room.id, n);
    } catch (err: any) {
      this.loadError = err?.error?.message || 'Could not save the number of cameras -- check the backend is reachable.';
    }
  }

  isEditingCamera(room: RoomFormState): boolean {
    return room.editingIndex !== null;
  }

  startAddCamera(room: RoomFormState) {
    if (room.cameras.length >= room.cameraCount) return;
    room.editingIndex = -1;
    room.draftCameraId = null;
  }

  startEditCamera(room: RoomFormState, index: number) {
    // Editing only ever means "swap which camera this slot points at" --
    // deleting and re-adding is simpler than a separate update endpoint for
    // a join row that's just two foreign keys.
    room.editingIndex = index;
    room.draftCameraId = room.cameras[index].cameraId;
  }

  async saveCameraDraft(room: RoomFormState) {
    if (room.draftCameraId == null) return;
    try {
      if (room.editingIndex === -1) {
        if (room.cameras.length >= room.cameraCount) return;
        await this.configService.addCameraToRoom(room.id, room.draftCameraId, room.cameras.length + 1);
      } else if (room.editingIndex !== null) {
        const existing = room.cameras[room.editingIndex];
        await this.configService.removeCameraFromRoom(existing.linkId);
        await this.configService.addCameraToRoom(room.id, room.draftCameraId, room.editingIndex + 1);
      }
      this.loadError = null;
      await this.refreshRoom(room);
      room.editingIndex = null;
      room.draftCameraId = null;
    } catch (err: any) {
      // e.g. "Crowd counting can use at most 6 cameras in total (all rooms together)"
      this.loadError = err?.error?.message || 'Could not save that camera -- check the backend is reachable.';
      await this.refreshRoom(room);
    }
  }

  cancelCameraDraft(room: RoomFormState) {
    room.editingIndex = null;
    room.draftCameraId = null;
  }

  async deleteCamera(room: RoomFormState, index: number) {
    try {
      await this.configService.removeCameraFromRoom(room.cameras[index].linkId);
      await this.refreshRoom(room);
    } catch {
      this.loadError = 'Could not remove that camera -- check the backend is reachable.';
    }
  }

  async saveRoom(room: RoomFormState, index: number) {
    room.savingName = true;
    try {
      await this.configService.updateRoom(room.id, room.name);
    } catch {
      this.loadError = 'Could not save the room name -- check the backend is reachable.';
    } finally {
      room.savingName = false;
    }
  }

  async cancelRoom(room: RoomFormState, index: number) {
    await this.refreshRoom(room);
  }

  // Re-pulls just this room's data from the shared config service after a
  // mutation, instead of a full-page reload -- the service already re-fetches
  // everything from the backend in reload().
  private async refreshRoom(room: RoomFormState) {
    await this.configService.reload();
    const fresh = this.configService.getRooms().find((r) => r.id === room.id);
    if (fresh) {
      Object.assign(room, fresh, { editingIndex: null, draftCameraId: null, savingName: false });
    }
  }

  private toFormState(rooms: CrowdRoom[]): RoomFormState[] {
    return rooms.map((room) => ({
      ...room,
      editingIndex: null,
      draftCameraId: null,
      savingName: false,
      occupancyDraft: null,
      settingOccupancy: false,
      occupancyMsg: '',
      occupancyMsgIsError: false,
    }));
  }

  // ---- Set Occupancy -- people already inside a room when counting starts ---- //

  // Reads the occupancies already set, so they can be shown in the boxes.
  // Best effort: if the backend can't answer the boxes just show the example.
  private async loadCurrentOccupancy(): Promise<void> {
    try {
      const data: any = await firstValueFrom(this.http.get(`${environment.apiUrl}/crowd-counting/state`));
      this.currentOccupancy = data.room_base || {};
    } catch {
      // ignore -- see above
    }
  }

  hasOccupancy(room: RoomFormState): boolean {
    return room.roomId in this.currentOccupancy;
  }

  // The faded "watermark" inside the box: the number already set for this
  // room, or an example when none has been set yet.
  occupancyPlaceholder(room: RoomFormState): string {
    return this.hasOccupancy(room) ? String(this.currentOccupancy[room.roomId]) : 'e.g. 7';
  }

  occupancyValid(room: RoomFormState): boolean {
    const raw = room.occupancyDraft;
    if (raw === null || raw === undefined || (raw as unknown) === '') return false;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n <= 100000;
  }

  // Tells the NETRA backend how many people are inside right now. The room's total
  // becomes that number and every camera's IN / OUT in the room restarts at 0
  // (like the Reset Count button, but for this one room).
  async setOccupancy(room: RoomFormState) {
    if (!this.occupancyValid(room) || room.settingOccupancy) return;
    const count = Number(room.occupancyDraft);
    if (!window.confirm(`Set "${room.name}" to ${count} people inside, and reset its IN / OUT to 0?`)) return;

    room.settingOccupancy = true;
    room.occupancyMsg = '';
    try {
      await firstValueFrom(
        this.http.post(`${environment.apiUrl}/crowd-counting/set-occupancy`, { room_id: room.roomId, occupancy: count })
      );
      room.occupancyMsg = `Occupancy set to ${count}. IN / OUT reset to 0.`;
      room.occupancyMsgIsError = false;
      this.currentOccupancy = { ...this.currentOccupancy, [room.roomId]: count };
      room.occupancyDraft = null; // the box goes back to empty and shows the new number as its watermark
    } catch {
      room.occupancyMsg = 'Could not set the occupancy -- is the backend running?';
      room.occupancyMsgIsError = true;
    } finally {
      room.settingOccupancy = false;
    }
  }

  // ---- Line calibration -- one snapshot frame, click 2 points, save ---- //

  openLineCalibration(camera: CrowdCamera) {
    this.calibrating = camera;
    this.calibPoints = [];
    this.calibInvert = false;
    this.savedLine = null;
    this.calibError = null;
    this.snapshotUrl = null;
    this.calibLoading = true;
    this.loadSavedLine(camera);

    this.http
      .post(`${environment.apiUrl}/crowd-counting/camera/${camera.cameraId}/snapshot`, {}, { responseType: 'blob' })
      .subscribe({
        next: (blob) => {
          this.calibLoading = false;
          this.snapshotUrl = URL.createObjectURL(blob);
        },
        error: () => {
          this.calibLoading = false;
          this.calibError = 'Could not get a snapshot from this camera -- check it is reachable and the credentials are correct.';
        },
      });
  }

  // Best effort: if the backend can't be reached, or the camera has no saved line, nothing is shown.
  private loadSavedLine(camera: CrowdCamera) {
    const key = String(camera.cameraId);
    this.http.get<any>(`${environment.apiUrl}/crowd-counting/line-config`).subscribe({
      next: (cfg) => {
        const l = cfg?.[key];
        if (l && this.calibrating === camera) {
          this.savedLine = { p1: { x: l.x1, y: l.y1 }, p2: { x: l.x2, y: l.y2 }, invert: !!l.invert };
          this.calibInvert = !!l.invert;   // a new line keeps the saved IN / OUT direction unless changed
        }
      },
      error: () => {},
    });
  }

  onImageClick(event: MouseEvent, img: HTMLImageElement) {
    if (this.calibPoints.length >= 2) return;
    const rect = img.getBoundingClientRect();
    this.calibPoints.push({
      x: (event.clientX - rect.left) / rect.width,
      y: (event.clientY - rect.top) / rect.height,
    });
  }

  resetCalibPoints() {
    this.calibPoints = [];
  }

  // Computed in real rendered pixels (img.clientWidth/Height), not raw
  // percentages -- a percentage-only angle/length would come out wrong
  // whenever the image isn't square, since x% and y% map to different
  // pixel distances.
  lineStyle(img: HTMLImageElement | undefined, points: CalibPoint[] = this.calibPoints): { [key: string]: string } {
    if (!img || points.length !== 2) return {};
    const w = img.clientWidth;
    const h = img.clientHeight;
    const [p1, p2] = points;
    const x1 = p1.x * w;
    const y1 = p1.y * h;
    const dx = p2.x * w - x1;
    const dy = p2.y * h - y1;
    const length = Math.sqrt(dx * dx + dy * dy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    return {
      left: `${x1}px`,
      top: `${y1}px`,
      width: `${length}px`,
      transform: `rotate(${angle}deg)`,
    };
  }

  // Just makes Angular redraw once the snapshot has loaded, so the lines/arrows get the image's real size.
  onCalibImageLoad() {}

  // The arrow drawn on a line: it starts at the middle of the line and points to the IN side.
  // Same rule as the counter (counter_core.py): without "Invert", walking from the line's first point
  // to its second, IN is on the left-hand side on screen; "Invert" flips it. In pixels of the image
  // as shown, that side is the direction (dy, -dx).
  arrowGeom(img: HTMLImageElement | undefined, p1: CalibPoint, p2: CalibPoint, invert: boolean) {
    if (!img || !img.clientWidth || !img.clientHeight) return null;
    const w = img.clientWidth;
    const h = img.clientHeight;
    const dx = (p2.x - p1.x) * w;
    const dy = (p2.y - p1.y) * h;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;
    let nx = dy / len;
    let ny = -dx / len;
    if (invert) { nx = -nx; ny = -ny; }
    const mx = ((p1.x + p2.x) / 2) * w;
    const my = ((p1.y + p2.y) / 2) * h;
    const shaft = 44;
    const tx = mx + nx * shaft;
    const ty = my + ny * shaft;
    const px = -ny;
    const py = nx;
    const head = `${tx + nx * 10},${ty + ny * 10} ${tx + px * 7},${ty + py * 7} ${tx - px * 7},${ty - py * 7}`;
    const clampX = (v: number) => Math.min(Math.max(v, 16), w - 16);
    const clampY = (v: number) => Math.min(Math.max(v, 14), h - 6);
    return {
      sx: mx, sy: my, tx, ty, head,
      inX: clampX(tx + nx * 22), inY: clampY(ty + ny * 22 + 4),
      outX: clampX(mx - nx * 24), outY: clampY(my - ny * 24 + 4),
    };
  }

  savedLineStyle(img: HTMLImageElement | undefined): { [key: string]: string } {
    return this.savedLine ? this.lineStyle(img, [this.savedLine.p1, this.savedLine.p2]) : {};
  }

  saveCalibration() {
    if (!this.calibrating || this.calibPoints.length !== 2) return;
    const camera = this.calibrating;
    const [p1, p2] = this.calibPoints;

    this.http
      .post(`${environment.apiUrl}/crowd-counting/line-config`, {
        // the line belongs to the Netra camera (kept when the camera moves to another room);
        // the backend then tells the AI program to read its cameras and lines again
        camera_id: camera.cameraId,
        p1: { x: p1.x, y: p1.y },
        p2: { x: p2.x, y: p2.y },
        invert: this.calibInvert,
      })
      .subscribe({
        next: () => {
          this.closeCalibration();
          const room = this.rooms.find((r) => r.cameras.some((c) => c.cameraId === camera.cameraId));
          if (room) void this.refreshRoom(room);   // updates the "Line not set" marks
        },
        error: (err) => {
          this.calibError = err?.error?.message || 'Could not save the line -- is the backend reachable?';
        },
      });
  }

  closeCalibration() {
    if (this.snapshotUrl) URL.revokeObjectURL(this.snapshotUrl);
    this.calibrating = null;
    this.snapshotUrl = null;
    this.calibPoints = [];
    this.savedLine = null;
  }
}
