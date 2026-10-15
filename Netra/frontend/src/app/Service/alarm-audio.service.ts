import { HttpClient } from '@angular/common/http';
import { Injectable, OnInit } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';

@Injectable({
  providedIn: 'root'
})
export class AlarmAudioService implements OnInit {
  baseURL:string = `${environment.apiUrl}`;
  headers: any;

  constructor( private readonly httpClient: HttpClient,
    private readonly sharedservice: SharedService)  {} 
     private playBeepCallback: (() => void) | null = null;
     ngOnInit(): void {
      this.headers = this.sharedservice.getHeaders(); 
     }
  registerBeepCallback(callback: () => void) {
    this.playBeepCallback = callback;
  }

  triggerBeep() {
    if (this.playBeepCallback) {
      this.playBeepCallback();
    }
  }
  getHealthStatus(){
    return this.httpClient.post(`${this.baseURL}/health/check`,{headers:this.headers})    
  }
}
