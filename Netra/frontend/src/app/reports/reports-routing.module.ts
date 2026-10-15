import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ParentGraphComponent } from './reports-graph/parent-graph/parent-graph.component';
import { DTSgraphComponent } from './reports-graph/dtsgraph/dtsgraph.component';
import { ChannelalarmfilterComponent } from './reports-graph/channelalarmfilter/channelalarmfilter.component';
import { ZonealarmfilterComponent } from './reports-graph/zonealarmfilter/zonealarmfilter.component';
import { DtsalarmstatusComponent } from './reports-graph/dtsalarmstatus/dtsalarmstatus.component';
import { ChannelalarmstatusComponent } from './reports-graph/channelalarmstatus/channelalarmstatus.component';
import { ZonealarmstatusComponent } from './reports-graph/zonealarmstatus/zonealarmstatus.component';
import { AlarmpieComponent } from './reports-graph/alarmpie/alarmpie.component';
import { AuthGuardGuard } from '../Guard/auth-guard.guard';
import { AlarmReportComponent } from './reports-graph/alarm-report/alarm-report.component';
import { LiveTempReportComponent } from './reports-graph/live-temp-report/live-temp-report.component';

const routes: Routes = [
 {
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
       {
        path: 'alarmreport',
        component: AlarmReportComponent
      },
       {
        path: 'temperaturereport',
        component: LiveTempReportComponent
      },
      {
        path: '',
        component: ParentGraphComponent
      },
      {
        path: 'dtsreports',
        component: DTSgraphComponent
      },
      {
        path: 'channelstatus',
        component: ChannelalarmfilterComponent
      },
      {
        path: 'zonestatus',
        component: ZonealarmfilterComponent
      },
      {
        path: 'dtsalarmstatus',
        component: DtsalarmstatusComponent
      },
      {
        path: 'channelalarmstatus',
        component: ChannelalarmstatusComponent
      },
      {
        path: 'zonealarmstatus',
        component: ZonealarmstatusComponent
      },
      {
        path: 'alarmstatus',
        component: AlarmpieComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReportsRoutingModule { }
