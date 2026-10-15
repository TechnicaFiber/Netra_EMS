import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-failurestatus',
  templateUrl: './failurestatus.component.html',
  styleUrls: ['./failurestatus.component.scss']
})
export class FailurestatusComponent {
  statusFlg: boolean = false;
  errormsg: any;

  constructor(@Inject(MAT_DIALOG_DATA) public data: any) {}

  ngOnInit(): void {
    this.statusFlg = this.data.flag;
    this.errormsg = this.statusFlg ? this.data.msg : 'Failure';
  }
}
