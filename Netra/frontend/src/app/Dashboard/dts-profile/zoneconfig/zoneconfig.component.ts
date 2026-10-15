import { Component } from '@angular/core';

@Component({
  selector: 'app-zoneconfig',
  templateUrl: './zoneconfig.component.html',
  styleUrls: ['./zoneconfig.component.scss']
})
export class ZoneconfigComponent {




  displayedColumns: string[] = [
    'Id',
    'ZoneStart',
    'ZoneEnd',
     'Relay',
     'MaxTemp',
     'MaxEnable',
     'MinTemp',
     'MinEnable',
     'Rate',
     'RateEnable',
     'Edit'
  ];
  dataSource = [
    {
      Id: 1 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      MinEnable: '',
      Rate: 0.00,
      RateEnable: ''
    },
    {
      Id: 2 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MaxEnable:'',
      MinTemp: 50.00,
      MinEnable: '',
      Rate: 0.00,
      RateEnable: ''
    },
    {
      Id: 3 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 3 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 4 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 5 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 6 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 7 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 8 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 9 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    },
    {
      Id: 10 ,
      ZoneStart: 0.00,
      ZoneEnd:0.00,
      Relay: 3,
      MaxTemp: 50.00,
      MinTemp: 50.00,
      Rate: 0.00,
    }
  ];

  onCheckboxChange(element: any) {
  console.log(`Checkbox with id ${element.Id} clicked. Value: ${element.MaxEnable}`);
  }

  editRow(element: any) {
    console.log(`Edit button clicked for row with Id: ${element.Id}`);
  }
  
  

}
