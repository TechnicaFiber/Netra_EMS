import { Component, Input, OnInit } from '@angular/core';

@Component({
  selector: 'app-no-data-available',
  templateUrl: './no-data-available.component.html',
  styleUrls: ['./no-data-available.component.scss']
})
export class NoDataAvailableComponent {
  @Input() data: any;
  userPopupVisible:boolean=false
  constructor(){

  }
  
  getHeaderText(): string {
    switch (this.data) {
      case 'zoneList':
        return "No zones were found.";
      case 'channelList':
        return "No channels were found.";
      case 'dtsList':
        return "No DTS devices were found.";
        case 'subZoneList':
        return "No subZones were found.";
        case 'User Management':
          return "No users were found.";
      default:
        return "";
    }
  }
  getSubheaderText(): string {
    switch (this.data) {
      case 'zoneList':
        return "Please add a new zone.";
      case 'channelList':
        return "Please add a new channel.";
      case 'dtsList':
        return "Please add a new DTS device.";
        case 'subZoneList':
          return "Please add a new subzone.";
          case 'User Management':
            return "Please add a new user.";
      default:
        return "";
    }
  }
  
  getButtonName(): string {
    switch (this.data) {
      case 'zoneList':
        return 'Add Zone';
      case 'channelList':
        return 'Add Channel';
      case 'dtsList':
        return 'Add DTS';
        case 'subZoneList':
        return 'Add Subzone';
        case 'User Management':
          return 'Add User';
      default:
        return "";
    }
  }

}
