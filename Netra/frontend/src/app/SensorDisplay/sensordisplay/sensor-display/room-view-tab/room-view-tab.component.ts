import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SocketService } from 'src/app/Service/socket.service';

@Component({
  selector: 'app-room-view-tab',
  templateUrl: './room-view-tab.component.html',
  styleUrls: ['./room-view-tab.component.scss']
})
export class RoomViewTabComponent {
  currentTab: string = 'Channel Path';
  constructor(@Inject(MAT_DIALOG_DATA) public data:any,public dialog:MatDialog,
   private readonly socketservice:SocketService){
    
  }  ngOnInit() {

   console.log(this.data)
      this.updateCurrentTab(0); 

   
  }

  updateCurrentTab(selectedTabIndex: number) {
    // const tabLabels = ['Channel Path', 'Zone Path'];
    // this.currentTab = `DTS Management/${tabLabels[selectedTabIndex]}`;  
    }
}
