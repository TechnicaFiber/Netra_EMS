import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SensortypeComponent } from './sensortype/sensortype.component';
import { SmokesensorComponent } from './smokesensor/smokesensor.component';
import { UvirsensorComponent } from './uvirsensor/uvirsensor.component';
import { ControlpanelComponent } from './controlpanel/controlpanel.component';
import { AuthGuardGuard } from 'src/app/Guard/auth-guard.guard';
import { HooterComponent } from './hooter/hooter.component';

const routes: Routes = [
{
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
      {
        path: '',
        component: SensortypeComponent
      },
      {
        path: 'smokesensor',
        component: SmokesensorComponent
      },
      {
        path: 'uvirsensor',
        component: UvirsensorComponent
      },
      {
        path: 'controlpanel',
        component: ControlpanelComponent
      }, {
        path: 'controlpanel',
        component: ControlpanelComponent
      },
      {
        path: 'hooter',
        component: HooterComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SensorRoutingModule { }
