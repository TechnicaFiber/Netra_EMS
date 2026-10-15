import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class FloormappingService {
 
  headers:any;
  baseURL:string = `${environment.apiUrl}`;

  constructor( private readonly httpClient: HttpClient,
    private readonly sharedservice: SharedService)  {}

  ngOnInit(): void {
    this.headers = this.sharedservice.getHeaders(); 
   } 

  

}
