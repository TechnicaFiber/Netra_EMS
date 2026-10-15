import { Injectable } from '@angular/core';
import { environment } from 'src/environment/environment';
import { SharedService } from './shared.service';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class ImageuploadService {
  headers:any;
  baseURL:string = `${environment.apiUrl}`;

  constructor( private readonly httpClient: HttpClient,
    private readonly  sharedservice: SharedService)  {}

  ngOnInit(): void {
    this.headers = this.sharedservice.getHeaders(); 
   }
   uploadImage(image:any){
      const formData=new FormData();
      console.log(formData)
      formData.append('image',image.file,image.file.name);
      if (image.dtsId) {
        formData.append('dtsId', image.dtsId);
      }
      if (image.channelId) {
        formData.append('channelId', image.channelId);
      }
       if (image.zoneId) {
        formData.append('zoneId', image.zoneId);
      }
      if (image.pageId) {
        formData.append('pageId', image.pageId);
      }
      if(image.userId){
        formData.append('userId', image.userId);
      }
      console.log(formData);
      
     
        return this.httpClient.post<any>( `${this.baseURL}/upload`,
          formData,
          { headers: this.headers })
      
      // catch (err) {
      //   console.log(err);
      //   alert("system error-contact admin");
      //   return err
      // }
    }
    deleteImage(image:any){
      return this.httpClient.post<any>( `${this.baseURL}/delete/image`,
        image,
        { headers: this.headers })
    }
}
