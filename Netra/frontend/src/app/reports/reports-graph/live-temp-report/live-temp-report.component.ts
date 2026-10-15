import { Component, OnInit } from '@angular/core';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { ReportsService } from 'src/app/Service/reports.service';
import { SensorService } from 'src/app/Service/sensor.service';
import { SharedService } from 'src/app/Service/shared.service';
import { Chart, registerables } from 'chart.js';

export interface DTS {
  id: any;
  dtsName: string;
  channelCount: number
}

export interface Channel {
  channelid: any;
  channelName: string
}

export interface Zone {
  zoneid: any
  zoneName: any
}

@Component({
  selector: 'app-live-temp-report',
  templateUrl: './live-temp-report.component.html',
  styleUrls: ['./live-temp-report.component.scss']
})
export class LiveTempReportComponent implements OnInit {
  sidebarOpen: boolean = true;
  deviceNames: any[] = [];
  channels: any[] = [];
  zones: any[] = [];
  alarmTypes: any[] = [];
  users: any[] = [];
  DTSlist: DTS[] = []
  Channellist: Channel[] = []
  Zonelist: Zone[] = []
  deviceId: any;
  dtsName: any;
  channelid: any;
  channelName: any;
  ZoneId: any
  ZoneName: any;
  zoneNames: string[] = [];
  chartDataAvailable: boolean = false;
  reportTypes = ['Daily', 'Weekly', 'Monthly', 'Yearly', 'Custom'];
  errorMessage: string = '';
  isLoading:boolean=false;
    selectedYear: Date | null = null;
today: string = new Date().toISOString().split('T')[0];
  filters: {
    reportType: string | null;
    fromDate: string | null;
    toDate: string | null;
    fromTime: string | null;
    toTime: string | null;
    dateRange: any;
    timeRange: any;
    deviceType: any;
    deviceName: any;
    channel: any;
    zone: any;

  } = {
      reportType: null,
      fromDate: null,
      toDate: null,
      fromTime: null,
      toTime: null,
      dateRange: null,
      timeRange: null,
      deviceType: null,
      deviceName: null,
      channel: null,
      zone: null,

    };
  chartLabels: string[] = [];
  maxTempData: number[] = [];
  rateData: number[] = [];
  deviationData: number[] = [];
  minTempData: number[] = [];
  selectedView: 'type' | 'status' = 'type';
  chart: any;
  actualTimes: string[] = [];
  dayMarkers: any[] = [];
  errorMessage1: string = ''
  maximumTimes: string[] = [];
minimumTimes: string[] = [];
rateTimes: string[] = [];
deviationTimes: string[] = [];
  constructor(private readonly sharedservice: SharedService,
    private reportservice: ReportsService,
    private sensorService: SensorService,
    private dtsService: DtsManagementService

  ) { }
  ngOnInit(): void {
    this.getDTSlist();

  }
  onSidebarToggled(isOpen: boolean) {
    this.sidebarOpen = isOpen;
  }

  clearFilter() {

    this.dtsService.filterClearClicked.emit();
    this.chartDataAvailable = false;

    this.filters = {
      reportType: null,
      fromDate: null,
      toDate: null,
      fromTime: null,
      toTime: null,
      dateRange: null,
      timeRange: null,
      deviceType: null,
      deviceName: null,
      channel: [],
      zone: []
    };

    this.channels = [];
    this.zones = [];

    this.deviceId = null;

    this.errorMessage = '';
    this.errorMessage1 = '';
    this.chartLabels = [];
    this.maxTempData = [];
    this.minTempData = [];
    this.rateData = [];
    this.deviationData = [];

    if (this.chart) {
      this.chart.destroy();
      this.chart = null;
    }
  }
  getDTSlist() {
    this.sharedservice.getDTSlist().subscribe((response: any) => {
      this.DTSlist = response.data
      this.deviceNames = this.DTSlist;
      this.channels = [];
      this.zones = [];
    })
  }

  onDeviceSelect(device: any) {

    if (!device) {
      this.deviceId = null;

      this.filters.channel = null;
      this.filters.zone = null;

      this.channels = [];
      this.zones = [];

      this.Channellist = [];

      return;
    }

    this.deviceId = device.id;

    this.filters.channel = null;
    this.filters.zone = null;

    this.channels = [];
    this.zones = [];
     this.errorMessage = '';

    this.getChannellist();
  }
  getChannellist() {
    let payload = {
      "deviceId": this.deviceId
    }
    this.sharedservice.getChannellist(payload).subscribe((response: any) => {
      this.Channellist = response.data
      this.channels = response.data;

      this.zones = [];
    })
  }
  onChannelSelect(channel: any) {
      this.errorMessage = '';

    if (!channel) {
      this.zones = [];
      this.filters.zone = null;
      return;
    }

    this.channelid = channel.id;

    this.getZonelist([channel.id]);
  }
  onZoneSelect(zone: any) {
    if (!zone) {
      this.ZoneId = null;
      return;
    }

    this.ZoneId = zone.id;
     this.errorMessage = '';
  }

  getZonelist(channelIds: any[]) {
    let payload = {
      channelId: channelIds
    }
    this.reportservice.getZoneURL(payload).subscribe((response: any) => {
      this.zones = response.data;
    })
  }
  getMinToDate(): string | null {
    if (!this.filters.fromDate) return null;

    const from = new Date(this.filters.fromDate);

    // Daily → allow same day
    if (this.filters.reportType === 'Daily') {
      return from.toISOString().split('T')[0];
    }

    // Weekly → start from same day
    if (this.filters.reportType === 'Weekly') {
      return from.toISOString().split('T')[0];
    }

    return null;
  }
  getMaxToDate(): string | null {
    if (!this.filters.fromDate) return null;

    const from = new Date(this.filters.fromDate);

    if (this.filters.reportType === 'Daily') {
      const nextDay = new Date(from);
      nextDay.setDate(from.getDate() + 1);

      return nextDay.toISOString().split('T')[0];
    }

    if (this.filters.reportType === 'Weekly') {
      const max = new Date(from);
      max.setDate(from.getDate() + 6);

      return max.toISOString().split('T')[0];
    }

    return null;
  }
  validateRange(): boolean {
    this.errorMessage1 = '';

    const { fromDate, toDate, fromTime, toTime, reportType } = this.filters;

    if (!fromDate || !toDate) return true;

    const from = new Date(`${fromDate}T${fromTime || '00:00'}`);
    const to = new Date(`${toDate}T${toTime || '23:59'}`);

    const diffMs = to.getTime() - from.getTime();

    if (diffMs < 0) {
      this.errorMessage1 = 'To Date should be greater than or equal to From Date';
      return false;
    }

    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    switch (reportType) {

      case 'Daily':
        if (diffDays > 1) {
          this.errorMessage1 = 'Daily: Time range must be within 24 hours';
          return false;
        }
        break;

      case 'Weekly':
        if (diffDays < 1 || diffDays > 7) {
          this.errorMessage1 = 'Weekly: Select between 1 and 7 days';
          return false;
        }

        break;

      case 'Monthly':
        if (diffDays <= 7 || diffDays > 30) {
          this.errorMessage1 = 'Monthly: 8 to 30 days only';
          return false;
        }
        break;

      case 'Yearly':
        if (diffDays <= 365) {
          this.errorMessage1 = 'Yearly: More than 1 year required';
          return false;
        }
        break;

      case 'Long Range':
        if (diffDays < 30 || diffDays > 365) {
          this.errorMessage1 = 'Long Range: Morethan 30 days to 1 year';
          return false;
        }
        break;
    }

    return true;
  }
  convertTo24Hour(time: string): string {
    if (!time) return '';

    const [timePart, modifier] = time.split(' ');
    let [hours, minutes] = timePart.split(':').map(Number);

    if (modifier === 'PM' && hours !== 12) {
      hours += 12;
    }

    if (modifier === 'AM' && hours === 12) {
      hours = 0;
    }

    return `${hours.toString().padStart(2, '0')}:${minutes}`;
  }
  formatDateTime(date: string, time: string): string {
    if (!date || !time) return '';
    return `${date} ${time}`;
  }
  applyFilter() {
      if (!this.filters.reportType) {
    this.errorMessage = 'Please select Report Type';
    return;
  }
 if (!this.filters.fromDate) {
    this.errorMessage = 'Please select From Date';
    return;
  }
 if (
  this.filters.reportType === 'Daily' ||
  this.filters.reportType === 'Weekly' ||
  this.filters.reportType === 'Custom'
) {

  if (!this.filters.toDate) {
    this.errorMessage = 'Please select To Date';
    return;
  }

  if (!this.filters.fromTime) {
    this.errorMessage = 'Please select From Time';
    return;
  }

  if (!this.filters.toTime) {
    this.errorMessage = 'Please select To Time';
    return;
  }
}
  if (!this.filters.deviceName) {
    this.errorMessage = 'Please select Device Name';
    return;
  }

  if (!this.filters.channel) {
    this.errorMessage = 'Please select Channel';
    return;
  }
    if (!this.filters.zone) {
      this.errorMessage = 'Please select Zone';
      return;
    }

    if (!this.validateRange()) return;

    let payload: any = {};
    if (this.filters.fromDate && this.filters.fromTime) {
      payload.startTime = this.formatDateTime(
        this.filters.fromDate,
        this.filters.fromTime
      );
    }

    if (this.filters.toDate && this.filters.toTime) {
      payload.endTime = this.formatDateTime(
        this.filters.toDate,
        this.filters.toTime
      );
    }


    if (this.filters.zone) {
      payload.zoneId = this.filters.zone.id;

    }
    const typeMap: any = {
      'Daily': 'hourly',
      'Weekly': 'hourly',
      'Monthly': 'daily',
      // 'Custom':'custom',
      'Yearly': 'monthly'
    };

    if (!this.filters.reportType) {
      this.errorMessage = 'Please select Report Type';
      return;
    }
    if (this.filters.reportType === 'Monthly' && this.filters.fromDate) {

      const [year, month] = this.filters.fromDate.split('-'); // "2026-01"

      const startTime = `${year}-${month}-01 00:00`;

      const lastDay = new Date(+year, +month, 0).getDate();
      const endTime = `${year}-${month}-${lastDay} 23:59`;

      payload.startTime = startTime;
      payload.endTime = endTime;
    }
    if (this.filters.reportType === 'Yearly' && this.filters.fromDate) {

      const year = this.filters.fromDate;

      payload.startTime = `${year}-01-01 00:00`;
      payload.endTime = `${year}-12-31 23:59`;
    }
    if (this.filters.reportType === 'Custom') {

      const from = new Date(`${this.filters.fromDate}T${this.filters.fromTime || '00:00'}`);
      const to = new Date(`${this.filters.toDate}T${this.filters.toTime || '23:59'}`);

      const diffMs = to.getTime() - from.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      if (diffDays <= 1) {
        payload.type = 'hourly';  // hourly
        // this.filters.reportType = 'Daily'; // for chart logic
      }
      else if (diffDays <= 7) {
        payload.type = 'hourly';
        // this.filters.reportType = 'Weekly';
      }
      else if (diffDays <= 30) {
        payload.type = 'daily';
        // this.filters.reportType = 'Monthly';
      }
      else {
        payload.type = 'monthly';
        // this.filters.reportType = 'Yearly';
      }
    }
    if (this.filters.reportType !== 'Custom') {
      payload.type = typeMap[this.filters.reportType];
    }// payload.reportType = this.selectedView === 'type' ? 'maximumTemperature' : 'averageTemperature';

    // this.reportservice.tempearureApply(payload).subscribe((response: any) => {
    //   if (response?.data) {
    //     this.processChartData(response.data);
    //   }
    // })
//     if (this.selectedView === 'type') {
//   this.reportservice.tempearureApply(payload).subscribe((response: any) => {
//       this.isLoading = false;
//     if (response?.data) {
//       this.chartDataAvailable = response?.data?.length > 0;
//       this.processChartData(response.data);
//     }
//   },
  
// );

// } else {
//   this.reportservice.averageTemperatureApply(payload).subscribe((response: any) => {
//       this.isLoading = false;
//     if (response?.data) {
//       this.chartDataAvailable = response?.data?.length > 0;

//       this.processChartData(response.data); 
//     }
//   });
// }
if (this.selectedView === 'type') {

  this.isLoading = true;
this.chartDataAvailable=false;

  this.reportservice.tempearureApply(payload).subscribe({
    
    next: (response: any) => {

      this.isLoading = false;

      if (response?.data) {
        this.chartDataAvailable = response.data.length > 0;
        this.processChartData(response.data);
      } else {
        this.chartDataAvailable = false;
      }
    },

    error: (err) => {

      this.isLoading = false;

      console.log(err);

      this.chartDataAvailable = false;
 this.clearChart();
      // this.errorMessage = 'Failed to load chart data';
    }

  });

} else {

  this.isLoading = true;
  this.chartDataAvailable = false;
  this.reportservice.averageTemperatureApply(payload).subscribe({

    next: (response: any) => {

      this.isLoading = false;

      if (response?.data) {
        this.chartDataAvailable = response.data.length > 0;
        this.processChartData(response.data);
      } else {
        this.chartDataAvailable = false;
      }
    },

    error: (err) => {

      this.isLoading = false;

      console.log(err);

      this.chartDataAvailable = false;
 this.clearChart();
      // this.errorMessage = 'Failed to load average temperature data';
    }

  });

}
  }

  processChartData(data: any[]) {

    this.chartLabels = [];
    this.maxTempData = [];
    this.minTempData = [];
    this.rateData = [];
    this.deviationData = [];
    this.actualTimes = [];
    this.maximumTimes = [];
this.minimumTimes = [];
this.rateTimes = [];
this.deviationTimes = [];
    this.zoneNames = [];
    this.dayMarkers = [];

    if (!data || data.length === 0) {
      this.updateChart();
      return;
    }

    // Monthly / Yearly / Custom handling
    if (this.filters.reportType === 'Monthly') {
      this.processDailyChart(data);
      return;
    }

    if (this.filters.reportType === 'Yearly') {
      this.processYearlyChart(data);
      return;
    }

    if (this.filters.reportType === 'Custom') {

      const from = new Date(`${this.filters.fromDate}T${this.filters.fromTime || '00:00'}`);
      const to = new Date(`${this.filters.toDate}T${this.filters.toTime || '23:59'}`);

      const diffDays = (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24);

      if (diffDays <= 7) {
      }
      else if (diffDays <= 30) {
        this.processDailyChart(data);
        return;
      }
      else {
        this.processYearlyChart(data);
        return;
      }
    }
const dataMap = new Map<string, any>();

data.forEach(item => {

  let formattedDate = item.date;

  if (formattedDate.includes('/')) {
    const [day, month, year] = formattedDate.split('/');
    formattedDate =
      `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  const key = `${formattedDate}_${item.hour}`;

  if (!dataMap.has(key)) {

    dataMap.set(key, {
      ...item,
      formattedDate
    });

  } else {

    const existing = dataMap.get(key);

    existing.maximumvalue = Math.max(
      existing.maximumvalue ?? 0,
      item.maximumvalue ?? 0
    );

    existing.minimumvalue = Math.min(
      existing.minimumvalue ?? 0,
      item.minimumvalue ?? 0
    );

    existing.temperatureratevalue = Math.max(
      existing.temperatureratevalue ?? 0,
      item.temperatureratevalue ?? 0
    );

    existing.deviationvalue = Math.max(
      existing.deviationvalue ?? 0,
      item.deviationvalue ?? 0
    );

    existing.maximumvaluetime =
      item.maximumvaluetime || existing.maximumvaluetime;

    existing.minimumvaluetime =
      item.minimumvaluetime || existing.minimumvaluetime;

    existing.temperatureratevaluetime =
      item.temperatureratevaluetime || existing.temperatureratevaluetime;

    existing.deviationvaluetime =
      item.deviationvaluetime || existing.deviationvaluetime;
  }
});

const sortedData = Array.from(dataMap.values())
  .sort((a: any, b: any) => {

    const d1 = new Date(
      `${a.formattedDate}T${String(a.hour).padStart(2, '0')}:00:00`
    );

    const d2 = new Date(
      `${b.formattedDate}T${String(b.hour).padStart(2, '0')}:00:00`
    );

    return d1.getTime() - d2.getTime();
  });

let currentDay = '';
let dayStartIndex = 0;

sortedData.forEach((item: any, index: number) => {

  const dateStr = item.formattedDate;

  if (currentDay !== dateStr) {

    if (currentDay) {

      this.dayMarkers.push({
        date: this.formatDate(currentDay),
        start: dayStartIndex,
        end: index - 1
      });
    }

    currentDay = dateStr;
    dayStartIndex = index;
  }

  this.chartLabels.push(
    this.formatHour(Number(item.hour), 0)
  );

  this.maxTempData.push(item.maximumvalue ?? 0);
  this.minTempData.push(item.minimumvalue ?? 0);
  this.rateData.push(item.temperatureratevalue ?? 0);
  this.deviationData.push(item.deviationvalue ?? 0);

  this.maximumTimes.push(item.maximumvaluetime || '');
  this.minimumTimes.push(item.minimumvaluetime || '');
  this.rateTimes.push(item.temperatureratevaluetime || '');
  this.deviationTimes.push(item.deviationvaluetime || '');

  this.zoneNames.push(item.zoneName || '');
});

if (currentDay) {

  this.dayMarkers.push({
    date: this.formatDate(currentDay),
    start: dayStartIndex,
    end: this.chartLabels.length - 1
  });
}

this.updateChart();

  }

  // formatDate(dateStr: string): string {
  //   const date = new Date(dateStr);

  //   return date.toLocaleDateString('en-GB', {
  //     day: 'numeric',
  //     month: 'short',
  //     year: 'numeric'
  //   });
  // }
  formatDate(dateStr: string): string {

  if (dateStr.includes('/')) {

    const [day, month, year] = dateStr.split('/');

    dateStr =
      `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  const date = new Date(dateStr);

  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}
  processDailyChart(data: any[]) {
    this.chartLabels = [];
    this.maxTempData = [];
    this.minTempData = [];
    this.rateData = [];
    this.deviationData = [];
    this.maximumTimes = [];
this.minimumTimes = [];
this.rateTimes = [];
this.deviationTimes = [];

    data.forEach(item => {
      this.chartLabels.push(this.formatDate(item.date));

      this.maxTempData.push(item.maximumvalue ?? 0);
      this.minTempData.push(item.minimumvalue ?? 0);
      this.rateData.push(item.temperatureratevalue ?? 0);
      this.deviationData.push(item.deviationvalue ?? 0);
     this.maximumTimes.push(item.maximumvaluetime || '');
this.minimumTimes.push(item.minimumvaluetime || '');
this.rateTimes.push(item.temperatureratevaluetime || '');
this.deviationTimes.push(item.deviationvaluetime || '');

      this.zoneNames.push(item.zoneName || '');
    });

    this.updateChart();
  }
  // processYearlyChart(data: any[]) {
  //   this.chartLabels = [];
  //   this.maxTempData = [];
  //   this.minTempData = [];
  //   this.rateData = [];
  //   this.deviationData = [];

  //   data.forEach(item => {
  // this.chartLabels.push(item.label);
  //     this.maxTempData.push(item.maximumvalue ?? 0);
  //     this.minTempData.push(item.minimumvalue ?? 0);
  //     this.rateData.push(item.temperatureratevalue ?? 0);
  //     this.deviationData.push(item.deviationvalue ?? 0);
  //       this.actualTimes.push(
  //       item.maximumvaluetime ||
  //       item.minimumvaluetime ||
  //       item.temperatureratevaluetime ||
  //       item.deviationvaluetime ||
  //       ''
  //     );

  //     this.zoneNames.push(item.zoneName || '');
  //   });

  //   this.updateChart();
  // }
  processYearlyChart(data: any[]) {

    this.chartLabels = [];
    this.maxTempData = [];
    this.minTempData = [];
    this.rateData = [];
    this.deviationData = [];
 this.maximumTimes = [];
this.minimumTimes = [];
this.rateTimes = [];
this.deviationTimes = [];
    this.zoneNames = [];

    if (!data || data.length === 0) {
      this.updateChart();
      return;
    }

    const monthMap = new Map<string, any>();

    data.forEach(item => {
      const key = item.label;

      if (!monthMap.has(key)) {
        monthMap.set(key, { ...item });
      } else {
        const existing = monthMap.get(key);

        existing.maximumvalue = Math.max(existing.maximumvalue ?? 0, item.maximumvalue ?? 0);
        existing.minimumvalue = Math.min(existing.minimumvalue ?? 0, item.minimumvalue ?? 0);
        existing.temperatureratevalue = Math.max(existing.temperatureratevalue ?? 0, item.temperatureratevalue ?? 0);
        existing.deviationvalue = Math.max(existing.deviationvalue ?? 0, item.deviationvalue ?? 0);

        // keep latest time
        existing.maximumvaluetime = item.maximumvaluetime || existing.maximumvaluetime;
      }
    });

    const finalData = Array.from(monthMap.values());

    finalData.forEach(item => {

      this.chartLabels.push(item.label); 

      this.maxTempData.push(item.maximumvalue ?? 0);
      this.minTempData.push(item.minimumvalue ?? 0);
      this.rateData.push(item.temperatureratevalue ?? 0);
      this.deviationData.push(item.deviationvalue ?? 0);

      this.maximumTimes.push(item.maximumvaluetime || '');
this.minimumTimes.push(item.minimumvaluetime || '');
this.rateTimes.push(item.temperatureratevaluetime || '');
this.deviationTimes.push(item.deviationvaluetime || '');

      this.zoneNames.push(item.zoneName || '');
    });

    this.updateChart();
  }
  processMonthlyChart(data: any[]) {

    this.chartLabels = [];
    this.maxTempData = [];
    this.minTempData = [];
    this.rateData = [];
    this.deviationData = [];
    this.maximumTimes = [];
this.minimumTimes = [];
this.rateTimes = [];
this.deviationTimes = [];

    if (!data || data.length === 0) {
      this.updateChart();
      return;
    }

    data.forEach(item => {
      this.chartLabels.push(item.label);

      this.maxTempData.push(item.maximumvalue ?? 0);
      this.rateData.push(item.temperatureratevalue ?? 0);
      this.deviationData.push(item.deviationvalue ?? 0);
      this.minTempData.push(item.minimumvalue ?? 0);
      this.maximumTimes.push(item.maximumvaluetime || '');
this.minimumTimes.push(item.minimumvaluetime || '');
this.rateTimes.push(item.temperatureratevaluetime || '');
this.deviationTimes.push(item.deviationvaluetime || '');

      this.zoneNames.push(item.zoneName || '');
    });

    this.updateChart();
  }
  updateChart() {
    
    if (this.chart) {
      this.chart.destroy();
    }

    const dayLabelPlugin = {
      id: 'dayLabelPlugin',
      afterDraw: (chart: any) => {
        const { ctx, chartArea, scales } = chart;
        const xScale = scales.x;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.font = '12px Arial';

        this.dayMarkers.forEach((day: any) => {

          const startPixel = xScale.getPixelForValue(day.start);
          const endPixel = xScale.getPixelForValue(day.end);

          const center = (startPixel + endPixel) / 2;

          ctx.fillText(
            day.date,
            center,
            chartArea.bottom + 35
          );

          // ctx.beginPath();
          // ctx.moveTo(endPixel, chartArea.top);
          // ctx.lineTo(endPixel, chartArea.bottom);
          // ctx.strokeStyle = '#e0e0e0';
          // ctx.stroke();
        });

        ctx.restore();
      }
    };

    this.chart = new Chart('tempChart', {
      type: 'line',
      data: {
        labels: this.chartLabels,
        datasets: [
          {
            label: 'Maximum Temperature (°C)',
            data: this.maxTempData,
            borderColor: 'red',
            fill: false
          },
          // {
          //   label: 'Minimum Temperature (°C)',
          //   data: this.minTempData,
          //   borderColor: 'blue',
          //   fill: false
          // },
            ...(this.minTempData.some(v => v > 0)
    ? [{
        label: 'Minimum Temperature (°C)',
        data: this.minTempData,
        borderColor: 'blue',
        fill: false
      }]
    : []),
          {
            label: 'Rate of Rise (°C/min)',
            data: this.rateData,
            borderColor: 'orange',
            fill: false
          },
          {
            label: 'Deviation (°C)',
            data: this.deviationData,
            borderColor: 'green',
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: {
            bottom: 55
          }
        },
        scales: {
          x: {
            ticks: {
              autoSkip: true,
              maxTicksLimit: 100,
              maxRotation: 0,
              minRotation: 0
            }
          },
           y: {
      title: {
        display: true,
        text: 'Temperature'
      }
    }
        },
        plugins: {

          tooltip: {
            callbacks: {

              title: () => '',

              // label: () => '',

              afterBody: (tooltipItems) => {
                const item = tooltipItems[0];
                const index = item.dataIndex;
                // const datasetLabel = item.dataset.label;
const datasetLabel = item.dataset.label || '';             
   // const time = this.actualTimes[index];   
                // const rawTime = this.actualTimes[index];
                let rawTime = '';

if (datasetLabel.includes('Maximum')) {
  rawTime = this.maximumTimes[index];
}
else if (datasetLabel.includes('Minimum')) {
  rawTime = this.minimumTimes[index];
}
else if (datasetLabel.includes('Rate')) {
  rawTime = this.rateTimes[index];
}
else if (datasetLabel.includes('Deviation')) {
  rawTime = this.deviationTimes[index];
}
                const time = this.formatExactDateTime(rawTime);
                const zone = this.zoneNames[index];

                let temp = item.raw;
                // return [
                //   // `X/Y: ${time} / ${temp}°C`,
                //   `Zone: ${zone}`,
                //   `Date & Time: ${time}`,
                //   // `${datasetLabel}: ${temp}`
                // ];
//                 if (this.selectedView === 'status') {

// if (this.filters.reportType === 'Yearly') {

//   return [
//     `Zone: ${zone}`,
//     `Month: ${this.chartLabels[index]}`
//   ];
// }
//  const onlyDate = rawTime ? rawTime.split(',')[0] : '';

// return [
//   `Zone: ${zone}`,
//   `Date: ${onlyDate}`
// ];
// }
// if (this.selectedView === 'status') {

//   if (this.filters.reportType === 'Yearly') {

//     return [
//       `Zone: ${zone}`,
//       `Month: ${this.chartLabels[index]}`
//     ];
//   }

//   const itemDate =
//     this.filters.reportType === 'Monthly'
//       ? this.chartLabels[index]
//       : this.dayMarkers.length
//         ? this.dayMarkers.find(
//             d => index >= d.start && index <= d.end
//           )?.date || ''
//         : '';

//   return [
//     `Zone: ${zone}`,
//     `Date: ${itemDate}`
//   ];
// }
if (this.selectedView === 'status') {

  let displayValue = '';

  // Yearly
  if (this.filters.reportType === 'Yearly') {

    displayValue = this.chartLabels[index];
  }

  // Monthly
  else if (this.filters.reportType === 'Monthly') {

    displayValue = this.chartLabels[index];
  }

  // Custom
  else if (this.filters.reportType === 'Custom') {

    const from = new Date(
      `${this.filters.fromDate}T${this.filters.fromTime || '00:00'}`
    );

    const to = new Date(
      `${this.filters.toDate}T${this.filters.toTime || '23:59'}`
    );

    const diffDays =
      (to.getTime() - from.getTime()) /
      (1000 * 60 * 60 * 24);

    // hourly custom
    if (diffDays <= 7) {

      displayValue =
        this.dayMarkers.find(
          d => index >= d.start && index <= d.end
        )?.date || '';
    }

    // daily custom
    else if (diffDays <= 30) {

      displayValue = this.chartLabels[index];
    }

    // monthly custom
    else {

      displayValue = this.chartLabels[index];
    }
  }

  // Daily / Weekly
  else {

    displayValue =
      this.dayMarkers.find(
        d => index >= d.start && index <= d.end
      )?.date || '';
  }

  return [
    `Zone: ${zone}`,
    `${this.filters.reportType === 'Yearly' ? 'Month' : 'Date'}: ${displayValue}`
  ];
}
return [
  `Zone: ${zone}`,
  `Date & Time: ${time}`,
];
              },
              label: (context) => {
                return `${context.dataset.label}: ${context.raw}`;
              }
            }
          },
          legend: {
            labels: {
              usePointStyle: false,
              pointStyle: 'line',
              boxWidth: 40,
              boxHeight: 2
            }
          }
        }
      },
      plugins: [dayLabelPlugin]
    });
  }
  formatHour(hour: number, minute: number = 0): string {
    const suffix = hour >= 12 ? 'PM' : 'AM';

    const formattedHour = hour % 12 === 0 ? 12 : hour % 12;

    const hh = formattedHour.toString().padStart(2, '0');
    const mm = minute.toString().padStart(2, '0');

    return `${hh}:${mm} ${suffix}`;
  }
  // formatExactDateTime(timeString: string): string {
  //   if (!timeString) return '';

  //   const [datePart, timePart] = timeString.split(', ');
  //   const [hourStr, minuteStr] = timePart.split(':');

  //   let hours = parseInt(hourStr, 10);
  //   const minutes = parseInt(minuteStr, 10);

  //   const suffix = hours >= 12 ? 'PM' : 'AM';
  //   hours = hours % 12 || 12;

  //   const mm = minutes.toString().padStart(2, '0');

  //   return `${datePart}, ${hours}:${mm} ${suffix}`;
  // }
  formatExactDateTime(timeString: string): string {

  if (!timeString) return '';

  const [datePart, timePart] = timeString.split(', ');
  const [hourStr, minuteStr] = timePart.split(':');

  let hours = parseInt(hourStr, 10);
  const minutes = parseInt(minuteStr, 10);

  // Handle 24 hour from API
  if (hours === 24) {
    hours = 0;
  }

  const suffix = hours >= 12 ? 'PM' : 'AM';

  hours = hours % 12 || 12;

  const mm = minutes.toString().padStart(2, '0');

  return `${datePart}, ${hours}:${mm} ${suffix}`;
}
  onViewChange() {
  if (this.filters.zone) {

        this.applyFilter();
  } 
 }
  getDateInputType(): string {
    switch (this.filters.reportType) {
      case 'Monthly':
        return 'month';
      case 'Yearly':
        return 'number';
      default:
        return 'date';
    }
  }
  isSinglePickerMode(): boolean {
    return this.filters.reportType === 'Monthly' ||
      this.filters.reportType === 'Yearly';
  }
  ngOnChanges() {
    if (this.isSinglePickerMode()) {
      this.filters.toDate = null;
    }
  }

  chosenYearHandler(normalizedYear: Date, datepicker: any) {
    const year = normalizedYear.getFullYear();

    this.filters.fromDate = year.toString();
    this.selectedYear = new Date(year, 0, 1);

    datepicker.close();
  }
  onReportTypeChange() {

  this.filters.fromDate = null;
  this.filters.toDate = null;
  this.filters.fromTime = null;
  this.filters.toTime = null;
  this.filters.deviceName = null;
  this.filters.channel = null;
  this.filters.zone = null;

  this.channels = [];
  this.zones = [];

  this.deviceId = null;

  this.errorMessage = '';
  this.errorMessage1 = '';

  this.chartDataAvailable = false;

  if (this.chart) {
    this.chart.destroy();
    this.chart = null;
  }
}
getFinalMaxDate(): string {

  // Daily / Weekly existing logic
  const reportMax = this.getMaxToDate();

  // if report max exists compare with today
  if (reportMax) {
    return reportMax > this.today
      ? this.today
      : reportMax;
  }

  // Custom / default
  return this.today;
}
onFromDateChange() {
  this.errorMessage = '';
}

onToDateChange() {
  this.errorMessage = '';
}

onFromTimeChange() {
  this.errorMessage = '';
}

onToTimeChange() {
  this.errorMessage = '';
}
clearChart() {
  this.chartLabels = [];
  this.maxTempData = [];
  this.minTempData = [];
  this.rateData = [];
  this.deviationData = [];
  this.maximumTimes = [];
  this.minimumTimes = [];
  this.rateTimes = [];
  this.deviationTimes = [];
  this.zoneNames = [];

  if (this.chart) {
    this.chart.destroy();
    this.chart = null;
  }
}
}
