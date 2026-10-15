import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DtsVisualizationComponent } from './dts-visualization/dts-visualization.component';
import { DtsProfileParentComponent } from './dts-profile-parent/dts-profile-parent.component';
import { AuthGuardGuard } from 'src/app/Guard/auth-guard.guard';

const routes: Routes = [
{
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
      {
        path: '',
        component: DtsProfileParentComponent
      },
      {
        path: 'profile',
        component: DtsVisualizationComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DtsProfileRoutingModule { }
