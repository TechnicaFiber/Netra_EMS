import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ReportsRoutingModule } from './reports-routing.module';
import { ParentGraphComponent } from './reports-graph/parent-graph/parent-graph.component';
import { SharedModule } from '../Shared/shared/shared.module';
import { AlarmgraphComponent } from './reports-graph/alarmgraph/alarmgraph.component';
import { DTSgraphComponent } from './reports-graph/dtsgraph/dtsgraph.component';
import { ChannelalarmfilterComponent } from './reports-graph/channelalarmfilter/channelalarmfilter.component';
import { ZonealarmfilterComponent } from './reports-graph/zonealarmfilter/zonealarmfilter.component';
import { DtsalarmstatusComponent } from './reports-graph/dtsalarmstatus/dtsalarmstatus.component';
import { ChannelalarmstatusComponent } from './reports-graph/channelalarmstatus/channelalarmstatus.component';
import { ZonealarmstatusComponent } from './reports-graph/zonealarmstatus/zonealarmstatus.component';
import { AlarmpieComponent } from './reports-graph/alarmpie/alarmpie.component';
import { FormsModule,ReactiveFormsModule } from '@angular/forms';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatDatepickerModule} from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
// import { BrowserModule } from '@angular/platform-browser';
import {MatButtonModule} from '@angular/material/button';
import {MatIconModule} from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatInputModule } from '@angular/material/input';
import { MatSidenavModule } from '@angular/material/sidenav';
import { AlarmReportComponent } from './reports-graph/alarm-report/alarm-report.component';
import { MatSelectModule } from '@angular/material/select';
import { LiveTempReportComponent } from './reports-graph/live-temp-report/live-temp-report.component';
import { MatTabsModule } from '@angular/material/tabs';
import { MatRadioModule } from '@angular/material/radio';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
@NgModule({
  declarations: [
    ParentGraphComponent,
    AlarmgraphComponent,
    DTSgraphComponent,
    ChannelalarmfilterComponent,
    ZonealarmfilterComponent,
    DtsalarmstatusComponent,
    ChannelalarmstatusComponent,
    ZonealarmstatusComponent,
    AlarmpieComponent,
    AlarmReportComponent,
    LiveTempReportComponent
  ],
  imports: [
    // NgModule,
    CommonModule,
    ReportsRoutingModule,
    SharedModule,
    FormsModule,
    MatIconModule,
    MatButtonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatInputModule,
    MatSidenavModule,
    MatSelectModule,
    MatTabsModule,
    MatRadioModule,
    MatCheckboxModule,
    MatTooltipModule
    // BrowserModule
  ]
})
export class ReportsModule { }
