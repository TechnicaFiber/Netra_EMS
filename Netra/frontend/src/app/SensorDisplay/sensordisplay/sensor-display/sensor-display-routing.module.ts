import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { RoomDisplayComponent } from './room-display/room-display.component';

const routes: Routes = [
  {
    path:'',
    component:RoomDisplayComponent
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SensorDisplayRoutingModule { }
