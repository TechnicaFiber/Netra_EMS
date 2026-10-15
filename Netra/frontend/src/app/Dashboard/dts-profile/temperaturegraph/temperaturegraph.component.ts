import { Component, ElementRef, Input, OnInit } from '@angular/core';
import {DateAdapter, NativeDateAdapter} from '@angular/material/core';
import { Chart } from 'chart.js/auto';
import { MatDatepickerInputEvent } from '@angular/material/datepicker';
import { TemperatureService } from 'src/app/Service/temperature.service';
import { DatePipe } from '@angular/common';
import { SharedService } from 'src/app/Service/shared.service';
import { Router } from '@angular/router';
import * as FileSaver from 'file-saver';
import * as XLSX from 'xlsx';
import { last } from 'rxjs';


@Component({
  selector: 'app-temperaturegraph',
  templateUrl: './temperaturegraph.component.html',
  styleUrls: ['./temperaturegraph.component.scss'],
  providers: [NativeDateAdapter,DatePipe],
})
export class TemperaturegraphComponent  {
 
  chart:any
  selectedChart :string ='chart'
  @Input() streamTitle: any;
  DTSstreamname:any
  selectedDTSid:any
  DTSlist :DTS[]=[];
  channelfirstName:any;
  channelNamefirst:any
  Channelist: Channel[]=[]
  Zonelist:Zone[]=[]
  channelNames:any
  channelId:any
  port:any
  ipAddress:any
  channelNumber:any
  deviceId:any
  fromDatePickerValue!:Date;
  toDatePickerValue!:Date;
  minDate:Date;
  maxDate:Date;
  formattedDate:any=null
  hasData:boolean=false
  pagename="tempgraph"
  zoneNameintemp:any
  zoneStartintemp:any
  maxtemp:any
  avgtemp:any
  devavg:any
  
zoneIds = [];
zoneNames = [];
zoneStarts = [];
zoneStops=[];
highestMaximumValues = [];
highestRateValues = [];
highestDeviationValues = [];
highestMin:any= [];

zoneData:zone[]=[]
maxAvg:any[]=[]
avgTemp:any=[]
devTemp:any=[]
zonestart:any=[]
zonestop:any=[]
zonenames:any=[]
zoneData2:maxzone[]=[]
maxAvg2:any[]=[]
avgTemp2:any=[]
devTemp2:any=[]
zonestart2:any=[]
zonestop2:any=[]
zonenames2:any=[]

minAvg:any=[]
 

  constructor(private _adapter:DateAdapter<any>,private datepipe:DatePipe,private readonly sharedservice:SharedService,private tempservice:TemperatureService,private router:Router){
          const today =new Date();
          this.minDate =new Date(today);
          this.minDate.setDate(today.getDate()-7)
          this.maxDate=new Date(today);
          this.maxDate.setDate(today.getDate()-1)
          this.fromDatePickerValue=new Date(today);
          this.fromDatePickerValue.setDate(today.getDate()-1)
         this._adapter.setLocale('en')
         
  }

  profileDTSID:any;
  ngOnInit(){
   
    this.sharedservice.currentDtsID.subscribe(id=>{
      this.deviceId=id;
      console.log(this.deviceId);
    })

    this.getDTSstream();
    this.formattedDate;
    console.log(this.formattedDate);
  } 

 getDTSstream(){
  const storedDTSid = localStorage.getItem('dtsID');
  
  if (storedDTSid) {
    this.deviceId = parseInt(storedDTSid, 10);  
  }

  this.sharedservice.getDTSlist().subscribe((response:any)=>{
  this.DTSlist=response.data
  const targettedDTSid = this.deviceId
  const matchedDTS = this.DTSlist.find((dts: any) => dts.id === targettedDTSid);
  if (matchedDTS) {
    this.DTSstreamname = matchedDTS.dtsName;
    localStorage.setItem('dtsID',targettedDTSid.toString());
  } else {
    console.log('No DTS found with the given ID.');
  }
   this.DTSlist=response.data
   this.testchannel(matchedDTS);
  })

  let payload={
    id:this.deviceId
  }
 }
 selectedStream(element:any){
  this.deviceId=element.id
  this.ipAddress = element.ipAddress
  this.port = element.port
  this.DTSstreamname=element.dtsName
  this.getChannellist();
  }

  testchannel(element:any){
    this.deviceId=element.id
    this.getChannellist();
    this.ipAddress =element.ipAddress;
  this.port = element.port;
  }


 getChannellist(){ 
  let channelBody={
    "deviceId":this.deviceId
  } 
  this.sharedservice.getChannellist(channelBody).subscribe((response:any)=>{
    const allchannels= response.data
    this.Channelist=allchannels;
    if(this.Channelist.length>0){
      this.channelfirstName=this.Channelist[0]
      this.selectedChannel(this.channelfirstName)
    }

  })
 }

 selectedChannel(element:any){
  this.channelId = element.id
  this.channelNamefirst=element.channelName
  this.channelNumber= element.channelNumber
 }

  onSubmit(){
    if(this.selectedChart ==='chart'){
      this.tempChart();
      this.tempChart();
    }
    else if (this.selectedChart ==='chart2'){
      this.maxtempChart();
      this.maxtempChart();
    }
  }
  downloadfile()
  {
    let payload={
      "channelID" : this.channelId,
       "Export": true
    } 
    let downloadObservable;
    let fileName:string;

    if(this.selectedChart=='chart'){
      downloadObservable = this.tempservice.getdata(payload);
      fileName = `${this.DTSstreamname}_${this.channelNamefirst}_average_temp_data.xlsx`;
    }
    else if(this.selectedChart=='chart2'){
      downloadObservable = this.tempservice.getMaxtemp(payload);
      fileName = `${this.DTSstreamname}_${this.channelNamefirst}_maximum_temp_data.xlsx`;
    }
   
    if (downloadObservable) {
      downloadObservable.subscribe((response: any) => {
        // Convert JSON data to CSV format
  const jsonData = response.message.data
        // Create a Blob object from the CSV data
const ws:XLSX.WorkSheet = XLSX.utils.json_to_sheet(jsonData);  
        // Create a download URL for the Blob
const wb: XLSX.WorkBook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb,ws,'Temperature Data');  
        // Create a temporary anchor element
        const excelBuffer:any = XLSX.write(wb,{bookType:'xlsx',type:'array'})
        const blob = new Blob([excelBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
        const url = window.URL.createObjectURL(blob)

        const a = document.createElement('a');
        a.href = url;
        a.download = fileName; // Set the desired file name
  
        // Append the anchor element to the DOM and trigger the click event
        document.body.appendChild(a);
        a.click();
  
        // Clean up: Remove the temporary anchor element and revoke the URL
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      });
    }
   
    
  }
 

dataAvailable:boolean=false;
tempChart(){
  this.formattedDate=this.datepipe.transform(this.fromDatePickerValue,'yyyy-MM-dd')
  let chartpayload={
    channelID:this.channelId,
    date:this.formattedDate
}
  console.log(chartpayload);
  this.tempservice.getdata(chartpayload).subscribe((response:any)=>{
  console.log(response.message);

this.zoneData=response.message.data

if(this.zoneData.length>0){
  this.dataAvailable=true
  console.log(this.zoneData);

  const iSingleChannel = 'minimumAverage' in this.zoneData[0];
  if(iSingleChannel){
     this.zoneData.forEach((item:zone)=>{
      console.log("Single");
      this.maxAvg.push(item.maxAverage)
      this.avgTemp.push(item.rateofriseAverage)
      this.minAvg.push(item.minimumAverage)
      this.zonenames.push(item.zoneName)
      this.zonestart.push(item.zoneStart)
      this.zonestop.push(item.zoneStop)
     })
console.log(this.minAvg,"INSIDE SINGLE");
this.createChart1(this.maxAvg,this.avgTemp,undefined,this.zonenames,this.zonestart,this.zonestop,this.minAvg)
  }
else{
  this.zoneData.forEach((item:zone)=>{
    this.maxAvg.push(item.maxAverage)
    this.avgTemp.push(item.rateofriseAverage)
    this.devTemp.push(item.deviationAverage)
    this.zonenames.push(item.zoneName)
    this.zonestart.push(item.zoneStart)
    this.zonestop.push(item.zoneStop)
   })
   console.log(this.maxAvg,"INSIDE MULTI");
   
   this.createChart1(this.maxAvg,this.avgTemp,this.devTemp,this.zonenames,this.zonestart,this.zonestop)
   
   }
}
 else{
  this.dataAvailable = false;
  console.log("No data Available");
}
  },
  (error)=>{
    this.dataAvailable = false;
    console.error("Error occured while fetching data:",error)
  }
  )    
}


maxtempChart(){
  this.formattedDate=this.datepipe.transform(this.fromDatePickerValue,'yyyy-MM-dd')
  let chartpayload={
    channelID:this.channelId,
    date:this.formattedDate
}
this.tempservice.getMaxtemp(chartpayload).subscribe((response:any)=>{
  console.log(response);
  this.zoneData2=response.message.data

  if(this.zoneData2.length>0){
this.dataAvailable=true

const iSingleChannel = 'highestMimumValue' in this.zoneData2[0];

if(iSingleChannel)
{
  this.zoneData2.forEach((item:maxzone)=>{
    this.maxAvg2.push(Number(item.highestMaximumValue.toFixed(2)))
    this.avgTemp2.push(Number(item.highestRateofriseValue.toFixed(2)))
    this.highestMin.push(Number(item.highestMimumValue.toFixed(2)))
    this.zonenames2.push(item.zoneName)
    this.zonestart2.push(item.zoneStart)
    this.zonestop2.push(item.zoneStop)
  })
  this.createChart2(this.maxAvg2,this.avgTemp2,undefined,this.zonenames2,this.zonestart2,this.zonestop2,this.highestMin)
}
else{
  this.zoneData2.forEach((item:maxzone)=>{
    this.maxAvg2.push(Number(item.highestMaximumValue.toFixed(2)))
    this.avgTemp2.push(Number(item.highestRateofriseValue.toFixed(2)))
    this.devTemp2.push(Number(item.highestDeviationValue.toFixed(2)))
    this.zonenames2.push(item.zoneName)
    this.zonestart2.push(item.zoneStart)
    this.zonestop2.push(item.zoneStop)
  })
  this.createChart2(this.maxAvg2,this.avgTemp2,this.devTemp2,this.zonenames2,this.zonestart2,this.zonestop2)

}
}

else{
    this.dataAvailable=false;
    console.log("No Data Available");
  }
},
(error)=>{
  this.dataAvailable = false;
  console.error("Error occured while fetching Data",error)
})
}

changeChartType(chartType:string){
  this.selectedChart = chartType;
  if(chartType==='chart'){
    this.createChart1();
  }
  else if(chartType ==='chart2'){
    this.createChart2();
  }
}

 

  createChart1(maxAvg?:any,avgtemp?:any,devTemp?:any,zonenames?:any,zonestart?:any,zonestop?:any,minAvg?:any){
  console.log(maxAvg,devTemp,avgtemp,zonenames,zonestart,zonestop);

if(this.chart){
  this.chart.destroy();
}

const dataset = [
  {
    label: " Max Value temperature ",
    data:maxAvg || [10,20],
    borderColor: '#0077b6', 
    backgroundColor: 'rgba(255, 99, 132, 0.2)',
    borderWidth: 1,
    pointBackgroundColor: '#0077b6',
  },
  {
    label: " Rate Value Temperature ",
    data:avgtemp ,
    backgroundColor: 'rgba(255, 165, 0, 0.2)', 
    borderColor: 'rgb(255, 165, 0)', 
    borderWidth: 1,
    pointBackgroundColor: 'rgb(255, 165, 0)', 
    
  },
];
if(minAvg &&minAvg.length>0){
  dataset.push(
    {
        label: " Minimum Value Temperature ",
        data:minAvg,
        backgroundColor: 'rgba(0, 128, 0, 0.2)', 
        borderColor: 'rgb(0, 128, 0)', 
        borderWidth: 1,
        pointBackgroundColor: 'rgb(0, 128, 0)',
    });
} 
if (devTemp && devTemp.length>0){
  dataset.push(
    {
          label: " Deviation Value Temperature ",
          data:devTemp ||[30,40],
          backgroundColor: 'rgba(255, 0, 0, 0.2)', 
          borderColor: 'rgb(255, 0, 0)', 
          borderWidth: 1,
          pointBackgroundColor: 'rgb(255, 0, 0)',
    }
  )
}
    this.chart = new Chart("MyChart",{
      type:'line',
      data:{
        labels:zonestart,
        datasets:dataset,
      },
      options:{
        aspectRatio:2.5,
        scales:{
          y: {
            type:'linear',
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.1)',
              display:false
            },
            ticks:{
              stepSize:5,
              maxTicksLimit:6
            },
            title:{
             display:true,
             text:'Temperature (°C)' ,
             font:{size:15,weight:'bold'}
            }
          },
          x: {
            type:'linear',
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.1)',
            },
            title:{
              display:true,
              text:'Distance (in m)' ,
              font:{size:15,weight:'bold'}
             }
            
          }
        },
        plugins:{
          tooltip: {
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            bodyFont: {
              size: 14,
            },
            titleFont: {
              size: 16,
              weight: 'bold',
            },
         callbacks:{
          title:(tooltipItems)=>{            
            return `${zonenames[tooltipItems[0].dataIndex]} (${zonestart[tooltipItems[0].dataIndex]} - ${zonestop[tooltipItems[0].dataIndex]})`;
          },
         
      

        label: function(context){
          let label = '';
          label += context.dataset.label + ' ' + context.parsed.y;
          return label;
        }
         }
          },
          
          legend: {
            display:false,
            position:'right',
            labels: {
              font: {
                size: 14,
              }
            }
          } 
        }
      }
      
    })
this.maxAvg=[]
this.avgTemp=[]
this.devTemp=[]
this.zonestart=[]
this.zonestop=[]
this.zonenames=[]
this.minAvg=[]
  }


  createChart2(maxAvg2?:any,avgTemp2?:any,devTemp2?:any,zonenames?:any,zonestart?:any,zonestop?:any,highestMin?:any){
console.log(maxAvg2,devTemp2,avgTemp2,zonenames,zonestart,zonestop);

if(this.chart){
  this.chart.destroy();
}

const  dataset2=[
  {
    label: " Max Value temperature ",
    data:maxAvg2,
    borderColor: '#0077b6', 
    backgroundColor: 'rgba(255, 99, 132, 0.2)',
    borderWidth: 1,
    pointBackgroundColor: '#0077b6',
   
  },
  {
    label: " Rate Value Temperature ",
    data:avgTemp2,
    backgroundColor: 'rgba(255, 165, 0, 0.2)', 
    borderColor: 'rgb(255, 165, 0)', 
    borderWidth: 1,
    pointBackgroundColor: 'rgb(255, 165, 0)', 
   
  },
];
if(highestMin && highestMin.length>0){
  dataset2.push(
    {
        label: " Minimum Value Temperature ",
        data:highestMin,
        backgroundColor: 'rgba(0, 128, 0, 0.2)',
        borderColor: 'rgb(0, 128, 0)', 
        borderWidth: 1,
        pointBackgroundColor: 'rgb(0, 128, 0)', 
    } );
}
if(devTemp2 && devTemp2.length>0)
 dataset2.push(
  {
    label: " Deviation Value Temperature ",
    data: devTemp2,
    backgroundColor: 'rgba(255, 0, 0, 0.2)', 
    borderColor: 'rgb(255, 0, 0)', 
    borderWidth: 1,
    pointBackgroundColor: 'rgb(255, 0, 0)',
  }
)

    this.chart = new Chart("MyChart",{
      type:'line',
      data:{
        labels:zonestart,
        datasets:dataset2
      },
      options:{
        aspectRatio:2.5,
        scales:{
          y: {
            type:'linear',
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.1)',
              display:false
            },
            ticks:{
              stepSize:5,
              maxTicksLimit:6
            },
            title:{
             display:true,
             text:'Temperature (°C)' ,
             font:{size:15,weight:'bold'}
            }
          },
          x: {
            type:'linear',
            beginAtZero: true,
            grid: {
              color: 'rgba(0, 0, 0, 0.1)',
            },
            title:{
              display:true,
              text:'Distance (in m)' ,
              font:{size:15,weight:'bold'}
              
             }
          }
        },
        plugins:{
          tooltip: {
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            bodyFont: {
              size: 14,
            },
            titleFont: {
              size: 16,
              weight: 'bold',
            },
         callbacks:{
          title:(tooltipItems)=>{
            return `${zonenames[tooltipItems[0].dataIndex]} (${zonestart[tooltipItems[0].dataIndex]} - ${zonestop[tooltipItems[0].dataIndex]}]`;

          },
          

        label: function(context){
          let label = '';
          label += context.dataset.label + ' ' + context.parsed.y;
          return label;
        }
         }
          },
          
          legend: {
            display:false
            
          } 
        }
      }
    })
    this.maxAvg2=[]
    this.avgTemp2=[]
    this.devTemp2=[]
    this.zonenames2=[]
    this.zonestart2=[]
    this.zonestop2=[]
    this.highestMin=[]
  }
 
 
}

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

export interface Channel{
  channelName:any,
  id:any
}

export interface Zone{
  zoneName:any
  zoneStart:any,
  zoneStop:any
}

export interface zone {
  zoneId: any;
  zoneName: any;
  zoneStart: any;
  zoneStop:any;
  maxAverage: any;
  rateofriseAverage: any;
  deviationAverage?: any;
  minimumAverage?:any
}

export interface maxzone {
    zoneId: any,
    zoneName: any,
    zoneStart: any,
    zoneStop:any,
    highestMaximumValue: any,
    highestRateofriseValue: any,
    highestDeviationValue?: any,
    highestMimumValue?:any
}



