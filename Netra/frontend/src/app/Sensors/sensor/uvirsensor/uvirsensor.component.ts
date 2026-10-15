import { Component } from '@angular/core';
import { UvirdialogComponent } from '../uvirdialog/uvirdialog.component';
import { MatDialog } from '@angular/material/dialog';

@Component({
  selector: 'app-uvirsensor',
  templateUrl: './uvirsensor.component.html',
  styleUrls: ['./uvirsensor.component.scss']
})
export class UvirsensorComponent {
  currentTab: string = 'UV-IR Sensor';
  SensorChecked:boolean=true; hasData: boolean =false;
  isLoading:boolean=true;
  pagename:string="Sensor"

constructor(public dialog:MatDialog){}

addsensorDialog(){
  const dialogRef = this.dialog.open(UvirdialogComponent);
  dialogRef.afterClosed().subscribe(result=>{
    console.log(result);
    
  })
}
}
