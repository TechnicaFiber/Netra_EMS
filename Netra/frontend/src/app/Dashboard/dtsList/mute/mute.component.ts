import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef, MatDialog } from '@angular/material/dialog';
import { SharedService } from 'src/app/Service/shared.service';
import { ResetallComponent } from '../resetall/resetall.component';

@Component({
  selector: 'app-mute',
  templateUrl: './mute.component.html',
  styleUrls: ['./mute.component.scss']
})
export class MuteComponent {

  receivedData:any

  constructor(@Inject(MAT_DIALOG_DATA) public data:any,
  public dialogRef:MatDialogRef<ResetallComponent>,
  private readonly sharedservice:SharedService,private readonly dialog:MatDialog){}

  ngOnInit(){
this.receivedData= this.data
console.log(this.receivedData);
  }

}
