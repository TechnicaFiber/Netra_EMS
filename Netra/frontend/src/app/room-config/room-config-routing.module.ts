import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { RoomlistComponent } from './roomlist/roomlist.component';

const routes: Routes = [
  {
    path:'',
    component:RoomlistComponent
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class RoomConfigRoutingModule { }
