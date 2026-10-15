import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { ConfigRoutingModule } from './config-routing.module';
import { PanelconfigComponent } from './panelconfig/panelconfig.component';
import {MatSidenavModule} from '@angular/material/sidenav';
import { SharedModule } from "../Shared/shared/shared.module";
import { AddpanelconfigComponent } from './addpanelconfig/addpanelconfig.component';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatButtonModule} from '@angular/material/button';
import {MatDialogModule} from '@angular/material/dialog';
import {MatTableModule} from '@angular/material/table';
import { FormsModule, ReactiveFormsModule, } from '@angular/forms';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { CameraDeviceMappingComponent } from './camera-device-mapping/camera-device-mapping.component';
import { UpdateCameraMappingComponent } from './update-camera-mapping/update-camera-mapping.component';

@NgModule({
  declarations: [
    PanelconfigComponent,
    AddpanelconfigComponent,
    CameraDeviceMappingComponent,
    UpdateCameraMappingComponent,
  ],
  imports: [
    CommonModule,
    ConfigRoutingModule,
    MatSidenavModule,
    SharedModule,
    MatMenuModule,
    MatIconModule,
    MatTooltipModule,
    MatButtonModule,
    MatDialogModule,
    MatTableModule,
    ReactiveFormsModule,
    MatProgressBarModule,
    FormsModule
]
})
export class ConfigModule { }
