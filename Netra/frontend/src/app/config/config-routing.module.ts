import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PanelconfigComponent } from './panelconfig/panelconfig.component';
import { CameraDeviceMappingComponent } from './camera-device-mapping/camera-device-mapping.component';
import { AuthGuardGuard } from '../Guard/auth-guard.guard';

const routes: Routes = [
  {
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
      {
        path: '',
        component: PanelconfigComponent
      },
      {
        path: 'cameramapping',
        component: CameraDeviceMappingComponent
      }
    ]
  }
   
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ConfigRoutingModule { }
