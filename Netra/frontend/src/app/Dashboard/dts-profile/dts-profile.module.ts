import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DtsProfileRoutingModule } from './dts-profile-routing.module';
import { DtsVisualizationComponent } from './dts-visualization/dts-visualization.component';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import {MatTabsModule} from '@angular/material/tabs';
import {MatCardModule} from '@angular/material/card';
import {MatTableModule} from '@angular/material/table';
import { TemperaturegraphComponent } from './temperaturegraph/temperaturegraph.component';
import { AlarmmanagementComponent } from './alarmmanagement/alarmmanagement.component';
import { ZoneconfigComponent } from './zoneconfig/zoneconfig.component';
import { HistoryalarmComponent } from './historyalarm/historyalarm.component';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {MatButtonToggleModule} from '@angular/material/button-toggle';
import { FormsModule,ReactiveFormsModule } from '@angular/forms';
// import { EditzoneComponent } from './editzone/editzone.component';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import {MatDialog, MatDialogModule} from '@angular/material/dialog';
import { ActiondialogComponent } from './actiondialog/actiondialog.component';
import { AlarmzoneComponent } from './alarmzone/alarmzone.component';
import {MatExpansionModule} from '@angular/material/expansion';
import {MatDatepickerModule} from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatInputModule} from '@angular/material/input';
import {MatPaginatorModule} from '@angular/material/paginator';
import {MatSelectModule} from '@angular/material/select';
import { ActionTimelineComponent } from './action-timeline/action-timeline.component';
import { DtsProfileParentComponent } from './dts-profile-parent/dts-profile-parent.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSidenavModule } from '@angular/material/sidenav';

@NgModule({
  declarations: [
    DtsVisualizationComponent,
    TemperaturegraphComponent,
    AlarmmanagementComponent,
    ZoneconfigComponent,
    HistoryalarmComponent,
    ActiondialogComponent,
    AlarmzoneComponent,
    ActionTimelineComponent,
    DtsProfileParentComponent,

  ],
  imports: [
    CommonModule,
    DtsProfileRoutingModule,
    SharedModule,
    MatTabsModule,
    MatCardModule,
    MatTableModule,
    MatCheckboxModule,
    FormsModule,
    ReactiveFormsModule,
    MatButtonToggleModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTooltipModule,
    MatSidenavModule,

    // BrowserAnimationsModule
  ],
})
export class DtsProfileModule { }
