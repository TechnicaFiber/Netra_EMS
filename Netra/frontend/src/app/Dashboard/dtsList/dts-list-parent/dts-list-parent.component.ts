import { Component } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatDrawer } from '@angular/material/sidenav';

@Component({
  selector: 'app-dts-list-parent',
  templateUrl: './dts-list-parent.component.html',
  styleUrls: ['./dts-list-parent.component.scss']
})
export class DtsListParentComponent {
  dashboarchecked=true;
  drawer!: MatDrawer;
  currentTab: string = 'Dashboard';
  constructor( private readonly dialog:MatDialog){}
  showDtsDetails: boolean = false;
  sidebarOpen: boolean = true;
  openDtsDetails() {
    console.log("fghj")
    this.showDtsDetails = !this.showDtsDetails;   
      console.log(this.showDtsDetails)
  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
}
