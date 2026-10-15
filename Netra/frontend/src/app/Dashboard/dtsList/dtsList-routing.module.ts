import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DtsListParentComponent } from './dts-list-parent/dts-list-parent.component';
import { AuthGuardGuard } from 'src/app/Guard/auth-guard.guard';
const routes: Routes = [
 {
    path: '',
    canActivateChild: [AuthGuardGuard],   
    children: [
      {
        path: '',
        component: DtsListParentComponent
      }
    ]
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DtsListRoutingModule { }
