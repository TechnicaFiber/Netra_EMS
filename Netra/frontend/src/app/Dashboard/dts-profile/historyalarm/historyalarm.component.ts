import { AfterViewInit, Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import { ActionTimelineComponent } from '../action-timeline/action-timeline.component';
import { DtsManagementService } from 'src/app/Service/dts-management.service';
import { SharedService } from 'src/app/Service/shared.service';
import { AlarmService } from 'src/app/Service/alarm.service';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { MatDatepickerInputEvent } from '@angular/material/datepicker';
import { SocketService } from 'src/app/Service/socket.service';
import * as html2pdf from 'html2pdf.js';

export interface DTS{
  port :string;
  createdAt:string;
  id: any;
  dtsName: string;
  channelCount: number;
  totalZoneCount: number;
  status: string;
  imageUrl: string | null;
  connectionType: string;
  ipAddress: string;
  slaveId: number | null;
  com: string | null;
}
export interface historyData{
id: number,
alarmType: string,
zoneId: number,
dateTime: any,
zoneName: string,
channelName: string,
alarmValue:any,
alarmposition:any,
alarmTimeline:alarmTimeline[]
}
export interface alarmTimeline{
  alarmStatus: string,
 comment: string,
 createdAt: string,
  date: string,
  ActionTakenBy: {
 userName: string
  },
  TaskAssignedTo: {
 userName: string
  }
}
@Component({
  selector: 'app-historyalarm',
  templateUrl: './historyalarm.component.html',
  styleUrls: ['./historyalarm.component.scss']
})
export class HistoryalarmComponent implements AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator
  filteredDataSource = new MatTableDataSource<historyData>()
  deviceId: any;
  dtsName: any;
  DTSlist :DTS[]=[];
  tableData!:historyData[] 
  isLoading: boolean = true;
  hasData: boolean =false;
  dataSource:any;
  roleId: any;
  isExporting: boolean = false; 
  startDate: Date | null = null;
endDate: Date | null = null;
  startDateString: any;
  endDateString: any;
  today: Date = new Date();
fromDate: Date | null = null;
  constructor(public dialog:MatDialog,
    private readonly dtsService:DtsManagementService,
    private readonly sharedService:SharedService,
    private alarmService:AlarmService, private readonly socketservice:SocketService){
      this.getRoleid();
    }

  ngAfterViewInit(){
    this.filteredDataSource.paginator = this.paginator;
   this.onGetDtslist();
  }
  displayedColumns: string[] = [ 'alarmType','channelName', 'zoneName','alarmValue','alarmposition', 'dateTime','alarmTimeline'];
  selectedChannel:string='';
  selectedZone:string='';
  selectedIssue:string=''
  channels: string[] = [];
  zones: string[] = [];
  isFilterVisible:boolean =false

  toggleFilter(){
    this.isFilterVisible = !this.isFilterVisible
  }

  applyFilter() {
    this.filteredDataSource.data = this.dataSource.data.filter((item: historyData) => {
      if (this.selectedChannel && item.channelName !== this.selectedChannel) {
        return false;
      }
      if (this.selectedZone && item.zoneName !== this.selectedZone) {
        return false;
      }
      return true;
    });
  
    this.channels = Array.from(new Set(this.filteredDataSource.data.map(data => data.channelName)));
    this.zones = Array.from(new Set(this.filteredDataSource.data.map(data => data.zoneName)));
  
    this.paginator.firstPage();
    this.filteredDataSource.paginator = this.paginator;
  }

  private socket:any
  async getSocketData(){
    this.socket = await  this.socketservice.socketConnect();
    console.log("Socket Connection establisheddd");
    
    this.socket.emit('alarmTriggered')
    this.socket.on('alarmTriggered',(data:any)=>{
      this.onGetHistoryData();
      
    })
  
  }
  
  resetFilters() {
    this.selectedChannel = ''; 
    this.selectedZone = ''; 
    this.applyFilter(); 
}
getRoleid(){
  this.roleId= this.sharedService.getroleId();
 }
onGetDtslist(){
  this.dtsService.GetData().subscribe((response:any)=>{
    this.DTSlist=response.data
    console.log(response)
 if (this.DTSlist.length > 0) {
  const defaultDts = this.DTSlist[0]; 
  this.selectDts(defaultDts);
   
  }
 })
   
}

selectDts(element:any) {
 
this.deviceId=element.id
this.dtsName=element.dtsName;

this.onGetHistoryData();
}
onGetHistoryData(){
   this.isLoading = true;
  this.hasData = false;
  let payload={
    deviceId:this.deviceId,
    startDate:this.startDateString,
    endDate:this.endDateString
  }
  console.log(payload)
this.alarmService.getHistoryData(payload).subscribe((response:any)=>{
console.log(response)
this.isLoading = false;
// if(response.data.length>0){
//   this.hasData = true;

// }
this.hasData = response.data && response.data.length > 0;
this.tableData=response.data;
this.filteredDataSource.data = this.tableData; 
const ELEMENT_DATA: historyData[] = [];
this.dataSource = new MatTableDataSource(this.tableData);
this.channels = Array.from(new Set(this.tableData.map(data => data.channelName)));
this.zones = Array.from(new Set(this.tableData.map(data => data.zoneName)));
})
}
formatDate(dateString: string): string {
  const dateObject = new Date(dateString);
  return dateObject.toLocaleString(); 
}
// addEvent(type: string, event: MatDatepickerInputEvent<Date>) {
//   if (type === 'start' && event.value) { 
//       this.startDate = event.value;
//       console.log(this.startDate)
//   } else if (type === 'end' && event.value) { 
//       this.endDate = event.value;
//   }
// }
addEvent(type: string, event: MatDatepickerInputEvent<Date>) {
  if (type === 'start' && event.value) {

    this.startDate = event.value;
    this.fromDate = event.value;

    if (this.endDate && this.endDate < this.startDate) {
      this.endDate = null;
    }

  } else if (type === 'end' && event.value) {
    this.endDate = event.value;
  }
}
applyDateRange() {
 if (!this.startDate || !this.endDate) {
    alert('Please select both Start Date and End Date');
    return;
  }


  if (this.startDate && this.endDate) {
    this. startDateString = this.formatDateToString(this.startDate);
    this. endDateString = this.formatDateToString(this.endDate);

  
this.onGetHistoryData();
  }
}
formatDateToString(date: Date): string {
  const year = date.getFullYear();
  const month = this.padZero(date.getMonth() + 1); 
  const day = this.padZero(date.getDate());
  return `${year}-${month}-${day}`;
}

padZero(num: number): string {
  return num < 10 ? '0' + num : num.toString();
}

exportToPDF() {
  const tableContentFullHtml = this.generateTableContent(this.filteredDataSource.filteredData);

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '100%';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.overflow = 'hidden';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    alert('Unable to create PDF iframe');
    try { document.body.removeChild(iframe); } catch (_) {}
    return;
  }

  // Ensure the HTML is a full document; if your generateTableContent returns full doc it will be used as-is
  let finalHtml = tableContentFullHtml;
  if (!/<!doctype html>|<html/i.test(tableContentFullHtml)) {
    // Inject print-friendly CSS that preserves layout but avoids breaks and expands to page width
    const injectedStyle = `
      <style>
        /* remove default body margins so PDF uses more width */
        html, body { margin: 0; padding: 0; width: 100%; -webkit-print-color-adjust: exact; box-sizing: border-box; }
        /* make table use full page width */
        table { width: 100% !important; border-collapse: collapse; table-layout: fixed; word-break: break-word; }
        thead { display: table-header-group; } /* repeat header */
        tbody { display: table-row-group; }
        /* avoid breaking rows or nested tables across pages */
        tr { page-break-inside: avoid; break-inside: avoid; -webkit-column-break-inside: avoid; }
        /* if you have nested alarm timeline table, mark with .nested to avoid break */
        .nested, table .nested { page-break-inside: avoid; break-inside: avoid; }
        /* tighten up fonts so wide tables fit */
        table.pdf-table, table.pdf-table td, table.pdf-table th { font-family: Arial, sans-serif; font-size: 11px; }
        th, td { padding: 6px; vertical-align: top; }
        /* allow long text to wrap instead of increasing cell height too much */
        td, th { white-space: normal; word-wrap: break-word; overflow-wrap: break-word; }
        /* optional: smaller font for nested timeline to reduce tall cells */
        .nested td, .timeline-cell { font-size: 10px; }
        /* optional: ensure page breaks favor css rules in html2pdf */
        @page { size: A4 landscape; margin: 8mm; }
      </style>
    `;

    finalHtml = `<!doctype html><html><head><meta charset="utf-8"><title>${this.dtsName || 'history'}</title>${injectedStyle}</head><body>${tableContentFullHtml}</body></html>`;
  } else {
    // the generateTableContent provided a full html: attempt to inject style into its <head>
    finalHtml = tableContentFullHtml.replace(/<head([^>]*)>/i, match => match + `
      <style>
        /* same print styles as above to enforce layout when full html is returned */
        html, body { margin: 0; padding: 0; width: 100%; -webkit-print-color-adjust: exact; box-sizing: border-box; }
        table { width: 100% !important; border-collapse: collapse; table-layout: fixed; word-break: break-word; }
        thead { display: table-header-group; }
        tr { page-break-inside: avoid; break-inside: avoid; -webkit-column-break-inside: avoid; }
        .nested, table .nested { page-break-inside: avoid; break-inside: avoid; }
        table.pdf-table, table.pdf-table td, table.pdf-table th { font-family: Arial, sans-serif; font-size: 11px; }
        td, th { padding: 6px; vertical-align: top; white-space: normal; word-wrap: break-word; overflow-wrap: break-word; }
        .nested td, .timeline-cell { font-size: 10px; }
        @page { size: A4 landscape; margin: 8mm; }
      </style>
    `);
  }

  iframeDoc.open();
  iframeDoc.write(finalHtml);
  iframeDoc.close();

  setTimeout(() => {
    try {
      const bodyElement = iframeDoc.body as HTMLElement;

      const options: any = {
        margin: 0.3,                         
        filename: `${this.dtsName || 'history'}_history_of_alarm.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'in', format: 'a4', orientation: 'landscape' },
        pagebreak: { mode: ['css', 'legacy', 'avoid-all'] } 
      };

      const html2pdfAny = (html2pdf as any);
      html2pdfAny().from(bodyElement).set(options).save()
        .then(() => { try { document.body.removeChild(iframe); } catch (_) {} })
        .catch((err: any) => {
          console.error('html2pdf error:', err);
          alert('Failed to generate PDF. Check console for details.');
          try { document.body.removeChild(iframe); } catch (_) {}
        });
    } catch (err) {
      console.error(err);
      alert('PDF generation failed');
      try { document.body.removeChild(iframe); } catch (_) {}
    }
  }, 600);
}
  generateTableContent(data: historyData[]): string {
    let tableContent = '<html><head><title>Table Data</title></head><body>';
    tableContent += '<table border="1">';
    tableContent += '<tr>';
    this.displayedColumns.forEach(column => {
      tableContent += '<th>' + this.getColumnHeader(column) + '</th>';
    });
    tableContent += '</tr>';
  
    data.forEach((row: historyData) => {
      tableContent += '<tr>';
      this.displayedColumns.forEach(column => {
        let cellData = '';
        if (column === 'dateTime') {
          cellData = this.formatDate(row[column as keyof historyData]);
        } else if (column === 'alarmTimeline') {
          cellData = this.formatAlarmTimeline(row[column as keyof historyData]);
        } else if (column ==='alarmValue'){
          const alarmValue= row[column as keyof historyData];
          cellData = alarmValue != null ? (Math.round((parseFloat(alarmValue.toString()) + Number.EPSILON) * 1000) / 1000).toFixed(2) : '-';
        }
        
        else {
          cellData = row[column as keyof historyData];
        }
        tableContent += '<td>' + cellData + '</td>';
      });
      tableContent += '</tr>';
    });
    tableContent += '</table></body></html>';
    return tableContent;
  }
  formatAlarmTimeline(alarmTimeline: alarmTimeline[]): string {
    let formattedData = '';

    formattedData += '<table border=".5">';
    formattedData += '<tr><th>Alarm Status</th><th>Date</th><th>Person Responsible</th>';
    if (alarmTimeline.some(timeline => timeline.TaskAssignedTo && timeline.TaskAssignedTo?.userName)) {
      formattedData += '<th>Task Assigned To</th>';
    }
    formattedData += '</tr>';
  
    alarmTimeline.forEach((timeline, index) => {
      formattedData += '<tr>';
      formattedData += `<td>${timeline.alarmStatus}</td>`;
      formattedData += `<td>${this.formatDate(timeline.date)}</td>`;
      formattedData += `<td>${timeline.ActionTakenBy?.userName||''}</td>`;
      if (timeline.TaskAssignedTo && timeline.TaskAssignedTo.userName) {
        formattedData += `<td>${timeline.TaskAssignedTo.userName}</td>`;
      }
      formattedData += '</tr>';
  
      if (index < alarmTimeline.length - 1) {
        formattedData += '<br>';
      }
    });
    formattedData += '</table>';
    return formattedData;
}

 
  getColumnHeader(column: string): string {
    switch (column) {
      case 'id':
        return 'Id';
      case 'alarmType':
        return 'Alarm Type';
      case 'channelName':
        return 'Channel';
      case 'zoneName':
        return 'Zone';
      case 'dateTime':
        return 'Date&Time';
      case 'alarmTimeline':
        return 'Actions';
      case 'alarmValue':
        return 'Alarm Value'
      case 'alarmposition':
        return 'Position'
      default:
        return '';
    }
  }
 
  OpentimelineDialog(i:any){
const dialogRef = this.dialog.open(ActionTimelineComponent,{
  data:i.alarmTimeline
})
  }
 
  exportToExcel(){
    const dataToExport = this.filteredDataSource.filteredData.map(item => {
      return {
          'Id': item.id,
          'Alarm Type': item.alarmType,
          'Channel': item.channelName,
          'Zone': item.zoneName,
          'Date&Time': this.formatDate(item.dateTime),
          'Actions': this.formatActionsForExcel(item.alarmTimeline),
          'Alarm Value':item.alarmValue,
          'Alarm Position':item.alarmposition
      };
  });
  const dtsName = this.dtsName || 'history';
  const fileName = `${dtsName}_history_of_alarm.xlsx`;
  const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataToExport);
  const workbook: XLSX.WorkBook = { Sheets: { 'data': worksheet }, SheetNames: ['data'] };
  const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const excelBlob = new Blob([excelBuffer], { type: 'application/octet-stream' });
  saveAs(excelBlob, fileName);
    
   
  }

  formatActionsForExcel(alarmTimeline: alarmTimeline[]): string {
    let formattedActions = '';
  
    alarmTimeline.forEach((timeline, index) => {
      formattedActions += `Alarm Status: ${timeline.alarmStatus}, `;
      formattedActions += `Date: ${this.formatDate(timeline.date)}, `;
      formattedActions += `Person Responsible: ${timeline.ActionTakenBy?.userName||''}, `;
      if (timeline.TaskAssignedTo && timeline.TaskAssignedTo.userName) {
        formattedActions += `Task Assigned To: ${timeline.TaskAssignedTo.userName}`;
      } else {
        formattedActions += `Task Assigned To: Not Assigned`; 
      }      formattedActions += ' ; ';
      formattedActions += '\r\n'; 
    });
  
    return formattedActions;
  }
  



}




