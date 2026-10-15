import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SharedRoutingModule } from './shared-routing.module';
import { FormsModule } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { DtsHeaderComponent } from './dts-header/dts-header.component';
import { DtsSidePanelComponent } from './dts-side-panel/dts-side-panel.component';
import { MatSidenavModule } from '@angular/material/sidenav';
import { DtslogoComponent } from './dtslogo/dtslogo.component';
import { ResetpasswordComponent } from './resetpassword/resetpassword.component';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { SuccessmessageComponent } from './successmessage/successmessage.component';
import { ConfirmationdialogComponent } from './confirmationdialog/confirmationdialog.component';
import { SuccessstatusComponent } from './successstatus/successstatus.component';
import { FailurestatusComponent } from './failurestatus/failurestatus.component';
import { MatIconModule } from '@angular/material/icon';
import { NoDataAvailableComponent } from './no-data-available/no-data-available.component';
import { DropDownContentsComponent } from './drop-down-contents/drop-down-contents.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { UserrestpasswordComponent } from './userrestpassword/userrestpassword.component';
import { FooterComponent } from './footer/footer.component';
import { AlarmDeviceDetailsComponent } from './alarm-device-details/alarm-device-details.component';
import { FilterDropdownComponent } from '../filter-dropdown/filter-dropdown.component';
@NgModule({
  declarations: [
    DtsHeaderComponent,
    DtsSidePanelComponent,
    DtslogoComponent,
    ResetpasswordComponent,
    SuccessmessageComponent,
    ConfirmationdialogComponent,
    SuccessstatusComponent,
    FailurestatusComponent,
    NoDataAvailableComponent,
    DropDownContentsComponent,
    UserrestpasswordComponent,
    FooterComponent,
    AlarmDeviceDetailsComponent,
    FilterDropdownComponent
  ],
  imports: [
    CommonModule,
    SharedRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    MatSidenavModule,
    MatDialogModule,
    MatIconModule,
    MatTooltipModule,
  ],
  exports:[
    DtsSidePanelComponent,
    DtsHeaderComponent,
    DtslogoComponent,
    ConfirmationdialogComponent,
    SuccessstatusComponent,
    FailurestatusComponent,
    NoDataAvailableComponent,
    DropDownContentsComponent,    
    FooterComponent,
    AlarmDeviceDetailsComponent,FilterDropdownComponent
  ]
})
export class SharedModule { }
