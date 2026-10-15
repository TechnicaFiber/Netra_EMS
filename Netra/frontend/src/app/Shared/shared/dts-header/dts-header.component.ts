import { ChangeDetectorRef, Component, Input } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { SharedService } from 'src/app/Service/shared.service';
import { UserrestpasswordComponent } from '../userrestpassword/userrestpassword.component';
import { LoginService } from 'src/app/Service/login.service';
import { DashboardService } from 'src/app/Service/dashboard.service';
import { Router } from '@angular/router';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-dts-header',
  templateUrl: './dts-header.component.html',
  styleUrls: ['./dts-header.component.scss']
})
export class DtsHeaderComponent {
  @Input() pageTitle: any;
  @Input() isFullScreen: boolean = false;
  roleId:any
  person:any
  alarmcount:any
  imageUrl:any
  private socket:any;
  userInitials: any;
 
  constructor(private readonly sharedservice:SharedService,
    private readonly dialog:MatDialog,private loginservice:LoginService,
     private dashboardservice:DashboardService, private cdr: ChangeDetectorRef,
     private router:Router, private readonly socketservice:SocketService){}
 
  ngOnInit(){
const  roleId = this.sharedservice.getroleId();
this.roleId=roleId
this.getUserInfo();
this.getalarmcount();
this.getSocketData();
this.sharedservice.alarmCleared$.subscribe(() => {
  this.getalarmcount();  
});

  }

  getUserInfo(){
    let payload={
      "roleId":this.roleId
    }
    this.sharedservice.getUser(payload).subscribe((response:any)=>{
      this.loginservice.setDataInLocalStorage('userId',response.message.data.id);
    this.person = response.message.data.userName
    this.userInitials = this.getInitials(this.person);
    let APIurl = this.dashboardservice.baseURL
    
    this.imageUrl = response.message.data.imageUrl 
    ? `${APIurl}${response.message.data.imageUrl}`
    : null;
    
    })
  }

  userreset(){
    const dialogRef = this.dialog.open(UserrestpasswordComponent,{
width:'20%'
    })
    dialogRef.afterClosed().subscribe
  }
  getInitials(name: string): string {
    if (!name) return '';
    const parts = name.trim().split(' ');
    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase(); 
    }
    return (
      parts[0].charAt(0).toUpperCase() +
      parts[parts.length - 1].charAt(0).toUpperCase()
    );
  }
  

  getalarmcount(){
    this.dashboardservice.getDTSDetails().subscribe((response:any)=>{
             this.cdr.detectChanges();

      this.alarmcount = response.data.totalAlarmsCount;
    })
  }

  redirectToAlarmPage(){
    this.router.navigate(['/list/profile'],{state:{tabIndex :1}});
  }

  async getSocketData(){
    this.socket = await this.socketservice.socketConnect();
          this.socket.emit('notification');

    this.socket.on('notification',(data:any)=>{
        if (data && typeof data.totalAlarmsCount !== 'undefined') {
          this.alarmcount = data.totalAlarmsCount;
          this.cdr.detectChanges();
        }
      
    });
  } 



}
