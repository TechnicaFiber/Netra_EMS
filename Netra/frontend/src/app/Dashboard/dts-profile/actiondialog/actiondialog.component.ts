import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef,MatDialog } from '@angular/material/dialog';
import { AlarmService } from 'src/app/Service/alarm.service';
import { SharedService } from 'src/app/Service/shared.service';
import { SuccessstatusComponent } from 'src/app/Shared/shared/successstatus/successstatus.component';

@Component({
  selector: 'app-actiondialog',
  templateUrl: './actiondialog.component.html',
  styleUrls: ['./actiondialog.component.scss']
})
export class ActiondialogComponent {
  @Output() dataUpdated = new EventEmitter<any>();

  datetime: any;
  comment:any;
  action: any;
  persons?:any=[]
  person:any
  selectedpersonId:any
  selectedNameAssignedto:any
  deviceId:any
  Alarmlist:any
  selectedPersonIds:any
  selectedNames:any
  selectedPerson:any
  actionperson:any
  actionTaken:any
 constructor(@Inject(MAT_DIALOG_DATA) public data: any,
 public dialogRef:MatDialogRef<ActiondialogComponent>,
 private alarmservice: AlarmService,
 private readonly sharedservice:SharedService,
 private readonly dialog:MatDialog){}
  receiveddata:any
  ngOnInit(){

    this.receiveddata= this.data.Element.zoneName
    this.datetime=this.data.Element.DateTime
    this.comment= this.data.Element.comment
    this.action = this.data.Action
    console.log(this.data,"datttttttttttttttt");
    
    this.actionTaken=this.action;
    if(this.data.Action ==='Acknowledge'||this.data.Action ==='Reset'){
      this.data.Element.disableEscalateBtn = true
    }
    this.getUserservice();
   
  }


  getUserservice(){
    let payload={
      "manager":true
    }
this.alarmservice.getUserList(payload).subscribe((response:any)=>{
   if(this.action=="Escalate"){
    const responseData = response.message.data;
    console.log(responseData);
    
    this.persons = responseData.map((user:any) => user);
  
        }
        else{
          this.sharedservice.getUserinfo().subscribe((response:any)=>{
           
            
            this.person = response.message.data.userName;
          })
          
        }
})
  }



  onPersonSelctionChange(event:any){    
    this.selectedpersonId = event.value;
  const selected = this.persons.find((p:any) => p.id === event.value);
  this.selectedNames = selected?.userName;
    console.log("Selected ID:", this.selectedpersonId);
    console.log("Selected Name:", this.selectedNames);


}

escalatedisable:boolean=false
isSaveAttempted = false;
  savebtn(){
   this.isSaveAttempted = true;

    if (this.action === 'Escalate' && !this.selectedpersonId) {
      return; 
    }
    if (this.data.Action === 'Acknowledge' || this.data.Action === 'Cleared') {
      let payload: any = {
        alarmStatus: this.data.Action,
        actionTakenBy:this.data.actionTakenBy,
        comment: this.comment,
        alarmId: this.data.Element.alarmId ?? this.data.Element.id,
        device:this.data.Element.device || this.data.device
      };
    
      if (this.data.Action === 'Cleared') {
        payload.endTime = this.data.endTime ?? new Date().toISOString();
      }
       this.alarmservice.getAcknowledgeBtn(payload).subscribe((response:any)=>{
        if(response.success ==true ){
            
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: response.message
            },
            disableClose: true
          });
          this.delayack();
          this.escalatedisable = true
          const updatedData ={
            zone:this.receiveddata,
            updateddate:this.datetime,
            addedcomment:this.comment,
            actionnames:this.selectedNames,
            actionassigned:this.actionTaken,
            btnescalted:this.escalatedisable
          }
          this.dataUpdated.emit(updatedData)
          
          

          this.dialogRef.close(updatedData)
          
        }
       })
    }
    else if(this.data.Action === 'Escalate'){
      let payload ={
        "alarmStatus": 'Escalate',
        "AssignedToId": this.selectedpersonId,
        "comment": this.comment,
        "alarmId": this.data.Element.id,
       "device":this.data.Element.device || this.data.device

       }
       console.log(payload);
       this.alarmservice.getAcknowledgeBtn(payload).subscribe((response:any)=>{
        console.log("After Escalatedddd");
        console.log(response);
        if(response.success==true){
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: "Alarm Escalated successfully"
            },
            disableClose: true
          });
          this.delay();
        }
        this.dialogRef.close()
       })
    }
    else if (this.data.Action === 'Unacknowledge') {
      let payload = {
        alarmStatus: 'UnAcknowledge',   
        actionTakenBy: this.data.actionTakenBy,
        comment: this.comment,
        alarmId: this.data.Element.alarmId ?? this.data.Element.id,
        device:this.data.Element.device || this.data.device

      };
  
      this.alarmservice.getAcknowledgeBtn(payload).subscribe((response: any) => {
        if (response.success === true) {
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: { flag: true, msg: 'Alarm Unacknowledged successfully' },
            disableClose: true
          });
          this.delay();
        }
        this.dialogRef.close(payload);
      });
    }
    else{
      console.log("Resettedd");
      
      let payload ={
        "alarmStatus": 'Reset',
        "comment": this.comment,
        "alarmId": this.data.Element.id
       }
       this.alarmservice.getAcknowledgeBtn(payload).subscribe((response:any)=>{
        console.log(response);
        if(response.success ==true){
          this.dialog.open(SuccessstatusComponent, {
            width: '25%',
            data: {
              flag: true,
              msg: "Alarm Resetted successfully"
            },
            disableClose: true
          });
          this.delay();
        }
        this.dialogRef.close()
       })
    }
  }
  async delay() {
    await new Promise(resolve => setTimeout(resolve, 2000));
    this.dialog.closeAll();
  }
  async delayack() {
    await new Promise(resolve => setTimeout(resolve, 4000));
    this.dialog.closeAll();
  }


  getAlarmList(){
    let payload={
      "deviceId":this.data.DeviceId
    }
    console.log(payload);
    
    this.alarmservice.getAlarmlist(payload).subscribe((response:any)=>{
      console.log("Alarm List response",response.data);
      this.Alarmlist = response.data
    })
  }
  
  
}
