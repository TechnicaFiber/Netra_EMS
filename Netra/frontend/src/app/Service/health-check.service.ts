import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';

@Injectable({
  providedIn: 'root'
})
export class HealthCheckService {
  baseURL:string = `${environment.apiUrl}`
  headers:any

 constructor(private http: HttpClient) {}

  checkServer(): Observable<any> {
    return this.http.post(`${this.baseURL}/health/check`,{})    
  }
   checkHandshake(): Observable<any> {
    return this.http.post(`${this.baseURL}/handshake`,{})    
  }
}
