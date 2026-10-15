import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatSidenavModule } from '@angular/material/sidenav';

import { SharedModule } from 'src/app/Shared/shared/shared.module';
import { CrowdCountingRoutingModule } from './crowd-counting-routing.module';
import { LiveCountingComponent } from './live-counting/live-counting';
import { AddCameraComponent } from './add-camera/add-camera';

@NgModule({
  declarations: [LiveCountingComponent, AddCameraComponent],
  imports: [
    CommonModule,
    FormsModule,
    MatSidenavModule,
    SharedModule,
    CrowdCountingRoutingModule,
  ],
})
export class CrowdCountingModule {}
