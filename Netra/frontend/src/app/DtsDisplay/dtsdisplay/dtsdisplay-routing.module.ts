import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DtsDisplayComponent } from './dts-display/dts-display.component';

const routes: Routes = [
  {
    path:'',
    component:DtsDisplayComponent
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class DtsdisplayRoutingModule { }
