import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-fiberpath-tabs',
  templateUrl: './fiberpath-tabs.component.html',
  styleUrls: ['./fiberpath-tabs.component.scss']
})
export class FiberpathTabsComponent implements OnInit {
  dashboarchecked=true;
  currentTab: string = 'Fiber Path';
  sidebarOpen: boolean = true;

  constructor(){}
  ngOnInit() {

   
      this.updateCurrentTab(0); 

   
  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }
  updateCurrentTab(selectedTabIndex: number) {
    const tabLabels = ['Fiber Path', 'Zone Path'];
    this.currentTab = `DTS Management/${tabLabels[selectedTabIndex]}`;  }
 
}
