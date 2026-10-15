import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SharedService } from 'src/app/Service/shared.service';
import { FailurestatusComponent } from 'src/app/Shared/shared/failurestatus/failurestatus.component';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-resetall',
  templateUrl: './resetall.component.html',
  styleUrls: ['./resetall.component.scss']
})
export class ResetallComponent {

  receivedData:any
comment:string=''
resetDevices:{[key:string]:boolean}={}

  constructor(@Inject(MAT_DIALOG_DATA) public data:any,public dialogRef:MatDialogRef<ResetallComponent>,
  private readonly sharedservice:SharedService,private readonly dialog:MatDialog){}

  ngOnInit(){
this.receivedData= this.data
console.log(this.receivedData);
  }

  saveComment(){
    console.log(this.comment);
    let payload ={
      action:this.data.action,
      deviceId:this.data.dtsId,
      userId:this.data.userId,
      comment:this.comment,
    }
    this.sharedservice.getresetAll(payload).subscribe((response:any)=>{
      console.log(response);
     
      if(response.success ==true ){
        console.log("Sucesss");
        
        this.dialog.open(SuccessstatusComponent, {
          width: '25%',
          data: {
            flag: true,
            msg: "DTS Resetted successfully"
          },
          disableClose: true
        });
        this.dialogRef.close();
        if(this.data.key=="list"){
          window.location.reload();
        }
      }
      else{
        this.dialog.open(FailurestatusComponent,{
          width: '25%',
          data: {
            flag: true,
            msg: "DTS not resetted"
          },
          disableClose: true
        });
        this.dialogRef.close()
      }


    })
  }
}


