import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-confirmationdialog',
  templateUrl: './confirmationdialog.component.html',
  styleUrls: ['./confirmationdialog.component.scss']
})
export class ConfirmationdialogComponent {
  statusFlg:boolean=false
  msg: any;
  header:any;
  @Output() confirmClicked = new EventEmitter<boolean>();
  @Output() closeClick = new EventEmitter<boolean>();
constructor(@Inject(MAT_DIALOG_DATA) public data: any,
private dialogRef: MatDialogRef<ConfirmationdialogComponent>) { }

ngOnInit(): void {
 this.msg =  this.data.msg ;
 this.header=this.data.heading;
}
onConfirmClick(){
  this.confirmClicked.emit(true);
  this.dialogRef.close(true);

 }
 onclose(){
  this.closeClick.emit(true);
  this.dialogRef.close(true);

 }
}
