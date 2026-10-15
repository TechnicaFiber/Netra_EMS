import { Component, Input, OnInit } from '@angular/core';
import { MatTableDataSource } from '@angular/material/table';
import { MatDialog } from '@angular/material/dialog';
import { ResetpasswordComponent } from 'src/app/Shared/shared/resetpassword/resetpassword.component';
import { UserManagementService } from 'src/app/Service/user-management.service';
import { UpdateuserComponent } from '../updateuser/updateuser.component';
import { ConfirmationdialogComponent } from 'src/app/Shared/shared/confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SharedService } from 'src/app/Service/shared.service';
import { SocketService } from 'src/app/Service/socket.service';
import { RoomviewComponent } from 'src/app/SensorDisplay/sensordisplay/sensor-display/roomview/roomview.component';
export interface userList {
  id: any;
  role:any;
  email:any;
  userName:any;
  employeeId:any;
  phoneNumber:any;
  isActive:boolean
}
@Component({
  selector: 'app-user-management',
  templateUrl: './user-management.component.html',
  styleUrls: ['./user-management.component.scss']
})
export class UserManagementComponent implements OnInit {
  currentTab: string = 'User Management';
  usermanagementChecked:boolean=true;
  tableData!:userList[] 
  displayedColumns: string[] = ['name',
   'empid', 'emailid', 'phonenumber', 
   'role', 'status','action'];
  dataSource: any;
  hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="User Management"
  roleId:any
  sidebarOpen: boolean = true;
  socket:any
  selectedcameraid: any;
  isPopupOpen = false;

constructor(private readonly dialog:MatDialog,
  private userManagement:UserManagementService,
  private readonly sharedService:SharedService,
  private readonly socketService:SocketService,
){
    this.getRoleid();
  }
  ngOnInit(): void {
    this.OnGetUserList();
        this.getLiveStream();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  getRoleid(){
    this.roleId= this.sharedService.getroleId();
   }
  OnGetUserList(){
    this.userManagement.GetData().subscribe((response: any) => {
      console.log(response);
      
      this.isLoading = false;
      if(response.message.data.length>0){
        this.hasData = true;
      }
      this.tableData=response.message.data;
      this.dataSource = new MatTableDataSource(this.tableData);

    });
  }

 
  updateUser(updateType: any,i:any){
    console.log(updateType)

    const updateDialogRef = this.dialog.open(UpdateuserComponent, {
      width:'30%',
      height:'auto',
    data:{
      type:updateType,
      editData: updateType == 'edit' ? this.setEditData(i) : null
    },
      disableClose: true

    })
    updateDialogRef.componentInstance.saveClicked.subscribe((result) => {
      this.OnGetUserList();
    });
    
  }
  setEditData(i: any) {
    
    let data = {
      id: i.id,
      email: i.email,
      userName: i.userName,
      password: i.password,
      phoneNumber: i.phoneNumber,
      employeeId: i.employeeId,
      role:i.role,
      image:i.imageUrl,
      emailAccess:i.emailAccess
    }
    return data;
  }

  toggleUserStatus(i:any){
    const heading = i.isActive ? 'Deactivate User' : 'Activate User';
    const msg = i.isActive ? 'Are you sure you want to deactivate the user?' : 'Are you sure you want to activate the user?';
    const userStatusDialogRef= this.dialog.open(ConfirmationdialogComponent, {
  data: {
    msg: msg,
    heading:heading
  },
  width: '30%',
  disableClose: true
})
userStatusDialogRef.componentInstance.confirmClicked.subscribe(response=>{
  if (response) {
    this.onUserStatus(i);
    this.OnGetUserList();
  }
})
  }

  onUserStatus(i:any){
    let payload={
      id:i.id,
      isActive: !i.isActive,
    }
this.userManagement.userEdit(payload).subscribe((response:any)=>{
 this.setResponseStatusMessage(response)
})
  }

  resetPassword(i:any){
    console.log(i)
    const updateDialogRef = this.dialog.open(ResetpasswordComponent, {
      width:'30%',
    data:{
     id:i.id,
     email:i.email

    },
      disableClose: true

    })

  }
  onDeleteClick(i:any){
    const deletedialogref = this.dialog.open(ConfirmationdialogComponent, {
      data: {
        msg: 'Are you sure you want to delete the user?',
        heading:'Delete User'
      },
      width: '30%',
      disableClose: true
    });
    deletedialogref.componentInstance.confirmClicked.subscribe(response => {
      if (response) {
        this.onDelete(i);
        this.OnGetUserList();
      }
    });
  }
 onDelete(element:any){
this.userManagement.userDelete({ id: element.id }).subscribe((response:any)=>{
this.setResponseStatusMessage(response);
})
  }

  setResponseStatusMessage(response: any) {
    if (response.success) {
      this.dialog.open(SuccessstatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
      this.OnGetUserList();
      this.delay();

    }
    else {
      this.dialog.open(FailurestatusComponent, {
        width: '25%',
        data: {
          flag: true,
          msg: response.message
        },
        disableClose: true
      });
    }
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }



async getLiveStream() {
  console.log("socket-livestream");
  
  this.socket = await this.socketService.socketConnect();

  this.socket.on('latestlatestalarmCameraPopup', (data: any) => {
    console.log("latestlatestalarmCameraPopup:", data);
this.openCameraLive(data);
   
  });

 
}

openCameraLive(sensor:any){
  if (this.isPopupOpen) {
    return; 
  }
  this.isPopupOpen = true; 

  console.log("open")
this.selectedcameraid=typeof sensor === 'number' ? sensor : sensor?.sensorData?.id;

const dialogRef = this.dialog.open(RoomviewComponent, {

data:{
cameraId:this.selectedcameraid
},

disableClose: true
});
dialogRef.afterClosed().subscribe(() => {
this.isPopupOpen = false;
});
}
}
