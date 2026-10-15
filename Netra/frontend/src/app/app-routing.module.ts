import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuardGuard } from './Guard/auth-guard.guard';
const routes: Routes = [
  {
    path:'',
    loadChildren:()=>import('./Login/login/login.module').then(m=>m.LoginModule)
  },
  {
    path:'login',
    loadChildren:()=>import('./Login/login/login.module').then(m=>m.LoginModule)
  },
  {
    path:'signup',
    loadChildren:()=>import('./Signup/signup/signup.module').then(m=>m.SignupModule)
  },
  {
    path:'dashboard',
    loadChildren:()=>import('./Dashboard/dtsList/dtsList.module').then(m=>m.DtsListModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]
  },
  {
    path:'reports',
    loadChildren:()=>import('./reports/reports.module').then(m=>m.ReportsModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path: 'user-management',
    loadChildren: () => import('./Dashboard/usermanagement/usermanagement.module').then(m=>m.UsermanagementModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path: 'dtsmanagement',
    loadChildren: () => import('./dts-management/dts-management.module').then(m=>m.DtsManagementModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'sensor',
    loadChildren:()=>import('./Sensors/sensor/sensor.module').then(m=>m.SensorModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'camera',
    loadChildren:()=>import('./camera-management/camera-sensor/camera-sensor.module').then(m=>m.CameraSensorModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'configuration',
    loadChildren:()=>import('./config/config.module').then(m=>m.ConfigModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]
  },
  {
    path:'display',
    loadChildren:()=>import('./SensorDisplay/sensordisplay/sensor-display/sensor-display.module').then(m=>m.SensorDisplayModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path: 'dts',
    loadChildren: () => import('./DtsDisplay/dtsdisplay/dtsdisplay.module').then(m=>m.DtsdisplayModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'room',
    loadChildren:()=>import('./room-config/room-config.module').then(m=>m.RoomConfigModule) ,
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'list',
    loadChildren:()=>import('./Dashboard/dts-profile/dts-profile.module').then(m=>m.DtsProfileModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
  {
    path:'crowd-counting',
    loadChildren:()=>import('./crowd-counting/crowd-counting.module').then(m=>m.CrowdCountingModule),
    canActivate:[AuthGuardGuard],
     canLoad: [AuthGuardGuard]

  },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
