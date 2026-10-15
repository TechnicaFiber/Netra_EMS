import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CameraconfigComponent } from './cameraconfig/cameraconfig.component';
import { CameraMonitorComponent } from './camera-monitor/camera-monitor.component';
import { AuthGuardGuard } from 'src/app/Guard/auth-guard.guard';

const routes: Routes = [
 {
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
      {
        path: '',
        component: CameraconfigComponent
      },
      {
        path: 'monitoring',
        component: CameraMonitorComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CameraSensorRoutingModule { }
