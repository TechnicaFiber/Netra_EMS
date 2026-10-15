import { Component, OnInit } from '@angular/core';
import { SensorService } from 'src/app/Service/sensor.service';

@Component({
  selector: 'app-alarm-device-details',
  templateUrl: './alarm-device-details.component.html',
  styleUrls: ['./alarm-device-details.component.scss']
})
export class AlarmDeviceDetailsComponent implements OnInit {

  constructor(private sensorservice: SensorService) { }
isBeeping:boolean=true;
  hooters: any[] = [];
  ngOnInit(): void {
     this.getHooterList();
  }
   getHooterList() {
    this.sensorservice.gethooterlist().subscribe((res: any) => {
       if (res.success) {
        this.hooters = res.data || [];
      }
    });
  }

    muteHooter(hooter: any) {
    console.log("Mute clicked for:", hooter);
     hooter.clicked = !hooter.clicked;
    const payload={
      id: hooter.id,
    }
 this.sensorservice.muteHooter(payload).subscribe((res: any) => {
       if (res.success) {
      //  this.isBeeping=false;
      }
    });
  }
}