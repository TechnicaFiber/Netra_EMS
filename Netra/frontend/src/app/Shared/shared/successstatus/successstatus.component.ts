import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-successstatus',
  templateUrl: './successstatus.component.html',
  styleUrls: ['./successstatus.component.scss']
})
export class SuccessstatusComponent implements OnInit {
  statusFlg :boolean=false
  sucessmsg: any;

  constructor(@Inject(MAT_DIALOG_DATA) public data: any) { }

  ngOnInit(): void {
    this.statusFlg = this.data.flag;
    this.sucessmsg = this.statusFlg ? this.data.msg: 'Success';
   }
   
}

