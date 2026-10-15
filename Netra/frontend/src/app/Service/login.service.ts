import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from 'src/environment/environment';
import { HttpClient} from '@angular/common/http';


@Injectable({
  providedIn: 'root'
})
export class LoginService {
  baseAuthUrl = environment.apiUrl 

  constructor(private readonly httpClient: HttpClient, private router: Router) { }
  setDataInLocalStorage(variableName: any, data: any) {
    localStorage.setItem(variableName, data);
  }
  Login(loginObj: any) {
    return this.httpClient.post<any>(`${this.baseAuthUrl}/login`, loginObj);
  }
  SignUp(userObj: any) {
    return this.httpClient.post<any>(`${this.baseAuthUrl}/register`, userObj);
  }
  logout() {
    // Clear localStorage data
    localStorage.removeItem('token');
    localStorage.removeItem('roleId');
    
    // Redirect to login page
    this.router.navigate(['/login']);
  }

getCarouselImages() {
  return this.httpClient.get<string[]>(
    `${this.baseAuthUrl}/uploads/carousel_image`
  );
}
  getLogoIcon() {
return this.httpClient.get<string[]>(
    `${this.baseAuthUrl}/uploads/login_image`
  );}
  getDataFromLocalStorage(key: string): string | null {
    return localStorage.getItem(key);  // Retrieves data from localStorage
  }

  // Method to remove data from localStorage
  removeDataFromLocalStorage(key: string): void {
    localStorage.removeItem(key);  // Removes specific item from localStorage
  }

  // Method to clear all data from localStorage
  clearLocalStorage(): void {
    localStorage.clear();  // Clears all data from localStorage
  }
   IsUserLoggedIn() {
    return localStorage.getItem('token') != null;
  }
  validateToken() {
  return this.httpClient.get(`${this.baseAuthUrl}/validate-token`);
}

}
