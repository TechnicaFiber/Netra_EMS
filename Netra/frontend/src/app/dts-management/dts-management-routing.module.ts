import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SuccessmessageComponent } from '../Shared/shared/successmessage/successmessage.component';
import { AddDtsComponent } from './add-dts/add-dts.component';
import { DtsListComponent } from './dts-list/dts-list.component';
import { DtsChannelListComponent } from './dts-channel-list/dts-channel-list.component';
import { DtsZoneListComponent } from './dts-zone-list/dts-zone-list.component';
import { DtsSubZoneListComponent } from './dts-sub-zone-list/dts-sub-zone-list.component';
import { FiberpathDrawingComponent } from './fiberpath-drawing/fiberpath-drawing.component';
import { FiberpathTabsComponent } from './fiberpath-tabs/fiberpath-tabs.component';
import { AuthGuardGuard } from '../Guard/auth-guard.guard';

const routes: Routes = [
  // {
  //   path:'dtsList',
  //   component:DtsListComponent
  // },
  // {
  //   path:'channelList',
  //   component:DtsChannelListComponent
  // },
  // {
  //   path:'zoneList',
  //   component:DtsZoneListComponent
  // },
  // {
  //   path:'subZoneList',
  //   component:DtsSubZoneListComponent
  // },
  // {
  //   path:'pathDrawing',
  //   component:FiberpathTabsComponent
  // },
{
    path: '',
    canActivateChild: [AuthGuardGuard],  
    children: [
      {
        path: 'dtsList',
        component: DtsListComponent
      },
      {
        path: 'channelList',
        component: DtsChannelListComponent
      },
      {
        path: 'zoneList',
        component: DtsZoneListComponent
      },
      {
        path: 'subZoneList',
        component: DtsSubZoneListComponent
      },
      {
        path: 'pathDrawing',
        component: FiberpathTabsComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DtsManagementRoutingModule { }
