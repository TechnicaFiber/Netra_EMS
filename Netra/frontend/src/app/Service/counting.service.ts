import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment.prod';

// Talks to the crowd-counting-service (separate Node process, port 4100),
// not NETRA's own backend. No auth header — that service doesn't require
// one yet (see its README's Security note). Snapshot/line endpoints are
// only meaningful for cameras already assigned to a room in NETRA; the
// service 404s otherwise.
@Injectable({
  providedIn: 'root'
})
export class CountingService {
  baseURL: string = `${environment.countingApiUrl}`;

  constructor(private httpClient: HttpClient) { }

  snapshotUrl(cameraId: number): string {
    return `${this.baseURL}/cameras/${cameraId}/snapshot?t=${Date.now()}`;
  }

  getLine(cameraId: number) {
    return this.httpClient.get(`${this.baseURL}/cameras/${cameraId}/line`);
  }

  saveLine(cameraId: number, line: { points: { x: number; y: number }[]; inSide: string; frameWidth: number; frameHeight: number }) {
    return this.httpClient.put(`${this.baseURL}/cameras/${cameraId}/line`, line);
  }

  deleteLine(cameraId: number) {
    return this.httpClient.delete(`${this.baseURL}/cameras/${cameraId}/line`);
  }
}
