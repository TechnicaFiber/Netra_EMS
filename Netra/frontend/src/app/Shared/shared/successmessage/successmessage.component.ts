import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { AddChannelComponent } from 'src/app/dts-management/add-channel/add-channel.component';
import { AddSubZoneComponent } from 'src/app/dts-management/add-sub-zone/add-sub-zone.component';
import { AddZoneComponent } from 'src/app/dts-management/add-zone/add-zone.component';

@Component({
  selector: 'app-successmessage',
  templateUrl: './successmessage.component.html',
  styleUrls: ['./successmessage.component.scss']
})
export class SuccessmessageComponent {
  statusFlg :boolean=false
  sucessmsg: any;
  title:any;
  buttonTitle:any
  constructor(@Inject(MAT_DIALOG_DATA) public data: any,
  private readonly dialog:MatDialog) { }

  ngOnInit(): void {
    this.title=this.data.title;
    this.buttonTitle=this.data.buttonTitle;
    this.statusFlg = this.data.flag;
    this.sucessmsg = this.statusFlg ? this.data.msg: 'Success';
   }
   onAddClick(){
    if(this.buttonTitle=="Add Channel"){
      const updateDialogRef = this.dialog.open(AddChannelComponent, {
        width:'35%',
        height:'60%',
      data:{
        
      },
        disableClose: true
    
      })
    }
    else if(this.buttonTitle=="Zone"){
      const updateDialogRef = this.dialog.open(AddZoneComponent, {
        width:'40%',
        height:'89%',
      data:{
        
      },
        disableClose: true
    
      })
    }
    else {
      const updateDialogRef = this.dialog.open(AddSubZoneComponent, {
        width:'30%',
        height:'50%',
      data:{
        
      },
        disableClose: true
    
      })
    }
   
   }
   onCancel(){
    this.dialog.closeAll();
   }
}
