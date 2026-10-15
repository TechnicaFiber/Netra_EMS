import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import Chart from 'chart.js/auto';
import { ReportsService } from 'src/app/Service/reports.service';

@Component({
  selector: 'app-alarmgraph',
  templateUrl: './alarmgraph.component.html',
  styleUrls: ['./alarmgraph.component.scss']
})
export class AlarmgraphComponent{
  reportChecked=true
  reportstab: string = 'DTS Reports'; 


constructor(private reportservice:ReportsService){
}

  ngOnInit(){
    this.AlarmChart();
  }




  
  AlarmChart(): void {
    this.reportservice.getalarmtype().subscribe((response: any) => {
      const ctx = document.getElementById('barChart') as HTMLCanvasElement;
      const dtsNames = response.data.map((d: any) => d.dtsName);
  
      const allAlarmTypes = [
        {
          label: ' Maximum Temperature ',
          key: 'Maximum Temperature Alarm',
          backgroundColor: 'Red',
          borderColor: 'Red'
        },
        {
          label: ' Minimum Temperature ',
          key: 'Minimum Temperature Alarm',
          backgroundColor: 'lightgreen',
          borderColor: 'lightgreen'
        },
        {
          label: ' Fibre Break Alarm ',
          key: 'Fibre Break',
          backgroundColor: 'rgba(255, 0, 0, 0.463)',
          borderColor: 'rgba(255, 0, 0, 0.463)'
        },
        {
          label: ' Deviation ',
          key: 'Deviation Alarm',
          backgroundColor: 'lightblue',
          borderColor: 'lightblue'
        },
        {
          label: ' Rate Alarms ',
          key: 'Rate of Rise',
          backgroundColor: 'grey',
          borderColor: 'grey'
        },
        {
          label: ' Pre Alarm ',
          key: 'Pre Alarm',
          backgroundColor: 'orange',
          borderColor: 'orange'
        }
      ];
  
      const datasets = allAlarmTypes.map(alarm => {
        const data = response.data.map((d: any) => d[alarm.key] || 0);
        return {
          label: alarm.label,
          data,
          backgroundColor: alarm.backgroundColor,
          borderColor: alarm.borderColor,
          borderWidth: 1
        };
      });
  
      const filteredDatasets = datasets.filter(ds => ds.data.some((val: number) => val > 0));
  
      if (filteredDatasets.length === 0) {
        ctx.style.display = 'none';
        const container = ctx.parentElement;
        if (container) {
          container.innerHTML = '<div style="text-align:center; font-size:18px; padding:2rem;">No alarms found</div>';
        }
        return;
      } else {
        ctx.style.display = 'block';
      }
  
      new Chart(ctx, {
        type: 'bar',
        data: {
          labels: dtsNames,
          datasets: filteredDatasets
        },
        options: {
          responsive: true,
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: 'Count',
                color: 'black',
                font: { size: 16, weight: 'bold' }
              },
              ticks: { stepSize: 1 }
            },
            x: {
              title: {
                display: true,
                text: 'DTS',
                color: 'black',
                font: { size: 18, weight: 'bold' }
              }
            }
          },
          plugins: {
            title: {
              display: true,
              text: 'DTS Alarm Type',
              font: { size: 18 },
              color: 'black'
            },
            tooltip: {
              callbacks: {
                title: (tooltipItems) => {
                  const index = tooltipItems[0].dataIndex;
                  return `DTS: ${dtsNames[index]}`;
                },
                label: (tooltipItem) => {
                  const label = tooltipItem.dataset.label?.trim();
                  const value = tooltipItem.formattedValue;
                  return `${label}: ${value}`;
                }
              }
            }
          }
        }
      });
    });
  }
  



}


