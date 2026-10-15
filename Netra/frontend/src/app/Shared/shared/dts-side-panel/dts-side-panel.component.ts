import { Component, Input,ElementRef,Renderer2, AfterViewInit, ViewChild, EventEmitter, Output} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, NavigationEnd, Router,RouterEvent } from '@angular/router';
import { SharedService } from 'src/app/Service/shared.service';
import { UserrestpasswordComponent } from '../userrestpassword/userrestpassword.component';
import { SessionserviceService } from 'src/app/Service/sessionservice.service';

@Component({
  selector: 'app-dts-side-panel',
  templateUrl: './dts-side-panel.component.html',
  styleUrls: ['./dts-side-panel.component.scss']
})
export class DtsSidePanelComponent {
  @Input() dashboarChecked:boolean =false;
  @Input() dtsdisplay:boolean = false;
  @Input() usermanagementChecked:boolean =false;
  @Input() SensorChecked:boolean=false;
  @Input() SensorDisplayChecked:boolean =false;
  @Input() dtsListChecked:boolean=false;

  @Input() dtsprofileChecked:boolean =false;

  @Input() reportChecked:any

  issubmenuOpen:boolean=false;
  dtslist:any
  channellist:any;
  zonelist:any;
  subzonelist:any;
  fiberpath:any
  dtsreport:any;
  dtsalarmtype:any;
  channelalarmtype:any;
 zonestatus:any
 dtsalarmstatus:any
 channelalarmstatus:any
 zonealarmstatus:any
 alarmstatus:any
 sensortype:any
  roleId:any
  clicked:boolean=false
  currentSubMenuId: string = ''; 
  @Output() sidebarToggled = new EventEmitter<boolean>();
  logoutChannel = new BroadcastChannel('auth-channel');

constructor(private readonly sharedservice: SharedService,
  private router:Router ,private route:ActivatedRoute,private renderer: Renderer2, private el: ElementRef,
private sessionService: SessionserviceService){
  this.roleId=this.sharedservice.getroleId();
  console.log("Role IDDDDD",this.roleId);

}
isSidebarOpen = true;

toggleSidebar() {
  this.isSidebarOpen = !this.isSidebarOpen;
  this.sidebarToggled.emit(this.isSidebarOpen);
}


    logout() {
//       localStorage.removeItem('token');
//       localStorage.removeItem('roleId');
// // localStorage.clear();
//   localStorage.setItem('logout-event', Date.now().toString());
//  this.logoutChannel.postMessage('logout');
this.sessionService.logout();
      // this.router.navigate(['/login'],{ replaceUrl: true });
    
  }
 


}
