import { Component, OnInit } from '@angular/core';
import { DashboardService } from 'src/app/Service/dashboard.service';
export interface alarmDetails{
  totalDtsCount: number,
  totalAlarmsCount: number,
  alarmStatusCount: {
      Pending: string,
      Escalate: number,
      Reset: string,
      Acknowledge: string
  },
  alarmTypeCount: {
      preAlarm: string,
      maxTemperatureAlarm: string,
      rateAlarm:string,
      deviationAlarm: number
  }
}
@Component({
  selector: 'app-dtsdetails',
  templateUrl: './dtsdetails.component.html',
  styleUrls: ['./dtsdetails.component.scss']
})
export class DtsdetailsComponent implements OnInit {
  alarmDetails: any;
  individualAlarmData:any
  dtsName: any;
  constructor(private dashboardservice:DashboardService ){}
  ngOnInit(): void {
    this.onGetAlarmDetails();

  }

  onGetAlarmDetails(){
    this.dashboardservice.getDtsAlarmList().subscribe((response:any)=>{
      this.alarmDetails = response?.data?.data || {};
    })
  }
}
