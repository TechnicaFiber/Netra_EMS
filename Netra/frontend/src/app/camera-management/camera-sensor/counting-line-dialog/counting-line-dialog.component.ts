import { Component, ElementRef, Inject, OnInit, ViewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CountingService } from 'src/app/Service/counting.service';

type Point = { x: number; y: number };
type InSide = 'left' | 'right' | 'above' | 'below';

// Draws/edits the crowd-counting line for one camera. Points are stored in
// the snapshot's NATURAL pixel coordinates (frameWidth/frameHeight), not the
// on-screen canvas size, so the AI module can scale them to whatever
// resolution it actually processes frames at.
@Component({
  selector: 'app-counting-line-dialog',
  templateUrl: './counting-line-dialog.component.html',
  styleUrls: ['./counting-line-dialog.component.scss']
})
export class CountingLineDialogComponent implements OnInit {
  @ViewChild('canvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  cameraId: number;
  cameraName: string;

  loading = true;
  errorMsg = '';
  statusMsg = '';

  private img: HTMLImageElement | null = null;
  private ctx!: CanvasRenderingContext2D;
  private scale = 1;

  points: Point[] = [];
  inSide: InSide | null = null;
  hasSavedLine = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { cameraId: number; cameraName: string },
    private dialogRef: MatDialogRef<CountingLineDialogComponent>,
    private countingService: CountingService
  ) {
    this.cameraId = data.cameraId;
    this.cameraName = data.cameraName;
  }

  ngOnInit(): void {
    this.ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.loadExistingThenSnapshot();
  }

  private loadExistingThenSnapshot() {
    this.loading = true;
    this.errorMsg = '';
    this.countingService.getLine(this.cameraId).subscribe({
      next: (res: any) => {
        const existing = res?.data;
        if (existing) {
          this.points = existing.points;
          this.inSide = existing.inSide;
          this.hasSavedLine = true;
        }
        this.loadSnapshot();
      },
      error: (err) => {
        if (err.status === 404) {
          this.errorMsg = 'This camera is not assigned to a room in NETRA yet, so the counting service does not track it. Assign it to a room first.';
          this.loading = false;
        } else {
          this.loadSnapshot();
        }
      }
    });
  }

  private loadSnapshot() {
    const image = new Image();
    image.onload = () => {
      this.img = image;
      const maxW = 760, maxH = 480;
      this.scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight, 1);
      const canvas = this.canvasRef.nativeElement;
      canvas.width = image.naturalWidth * this.scale;
      canvas.height = image.naturalHeight * this.scale;
      this.loading = false;
      this.draw();
    };
    image.onerror = () => {
      this.errorMsg = 'Could not grab a live snapshot from this camera (check its rtsplink / that it is reachable).';
      this.loading = false;
    };
    image.src = this.countingService.snapshotUrl(this.cameraId);
  }

  onCanvasClick(ev: MouseEvent) {
    if (!this.img) return;
    const canvas = this.canvasRef.nativeElement;
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) * (canvas.width / rect.width)) / this.scale;
    const y = ((ev.clientY - rect.top) * (canvas.height / rect.height)) / this.scale;

    if (this.points.length >= 2) this.points = [];
    this.points.push({ x, y });
    if (this.points.length === 2) this.inSide = null;
    this.draw();
  }

  get orientation(): 'horizontal' | 'vertical' | null {
    if (this.points.length < 2) return null;
    const dx = Math.abs(this.points[1].x - this.points[0].x);
    const dy = Math.abs(this.points[1].y - this.points[0].y);
    return dx >= dy ? 'horizontal' : 'vertical';
  }

  get sideOptions(): InSide[] {
    return this.orientation === 'horizontal' ? ['above', 'below'] : ['left', 'right'];
  }

  chooseSide(side: InSide) {
    this.inSide = side;
    this.draw();
  }

  clearPoints() {
    this.points = [];
    this.inSide = null;
    this.draw();
  }

  private draw() {
    if (!this.img) return;
    const canvas = this.canvasRef.nativeElement;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.ctx.drawImage(this.img, 0, 0, canvas.width, canvas.height);

    if (this.points.length > 0) {
      this.ctx.fillStyle = '#2563eb';
      for (const p of this.points) {
        this.ctx.beginPath();
        this.ctx.arc(p.x * this.scale, p.y * this.scale, 5, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    if (this.points.length === 2) {
      const [a, b] = this.points;
      this.ctx.strokeStyle = '#2563eb';
      this.ctx.lineWidth = 3;
      this.ctx.beginPath();
      this.ctx.moveTo(a.x * this.scale, a.y * this.scale);
      this.ctx.lineTo(b.x * this.scale, b.y * this.scale);
      this.ctx.stroke();
      if (this.inSide) this.drawInArrow(a, b, this.inSide);
    }
  }

  private drawInArrow(a: Point, b: Point, side: InSide) {
    const midX = ((a.x + b.x) / 2) * this.scale;
    const midY = ((a.y + b.y) / 2) * this.scale;
    const dx = (b.x - a.x) * this.scale, dy = (b.y - a.y) * this.scale;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (side === 'right' || side === 'below') { nx = -nx; ny = -ny; }
    const arrowLen = 36;
    const tipX = midX + nx * arrowLen, tipY = midY + ny * arrowLen;

    this.ctx.strokeStyle = '#16a34a';
    this.ctx.fillStyle = '#16a34a';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(midX, midY);
    this.ctx.lineTo(tipX, tipY);
    this.ctx.stroke();
    this.ctx.beginPath();
    this.ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.font = '13px sans-serif';
    this.ctx.fillText('IN', tipX + 8, tipY + 4);
  }

  get canSave(): boolean {
    return this.points.length === 2 && !!this.inSide && !!this.img;
  }

  save() {
    if (!this.canSave || !this.img) return;
    this.countingService.saveLine(this.cameraId, {
      points: this.points,
      inSide: this.inSide as InSide,
      frameWidth: this.img.naturalWidth,
      frameHeight: this.img.naturalHeight
    }).subscribe({
      next: () => {
        this.hasSavedLine = true;
        this.statusMsg = 'Saved.';
      },
      error: (err) => {
        this.errorMsg = `Save failed: ${err?.error?.error || err.message}`;
      }
    });
  }

  deleteSaved() {
    this.countingService.deleteLine(this.cameraId).subscribe({
      next: () => {
        this.hasSavedLine = false;
        this.points = [];
        this.inSide = null;
        this.draw();
        this.statusMsg = 'Deleted.';
      },
      error: (err) => {
        this.errorMsg = `Delete failed: ${err?.error?.error || err.message}`;
      }
    });
  }

  close() {
    this.dialogRef.close();
  }
}
