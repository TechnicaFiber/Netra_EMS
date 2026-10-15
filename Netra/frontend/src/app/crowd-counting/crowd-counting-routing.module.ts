import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LiveCountingComponent } from './live-counting/live-counting';
import { AddCameraComponent } from './add-camera/add-camera';

const routes: Routes = [
  {
    path: '',
    component: LiveCountingComponent,
  },
  {
    path: 'add-camera',
    component: AddCameraComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class CrowdCountingRoutingModule {}
