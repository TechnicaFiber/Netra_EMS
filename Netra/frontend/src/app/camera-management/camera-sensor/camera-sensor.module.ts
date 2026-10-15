import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { CameraSensorRoutingModule } from './camera-sensor-routing.module';
import { CameraconfigComponent } from './cameraconfig/cameraconfig.component';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import {MatTableModule} from '@angular/material/table';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatButtonModule} from '@angular/material/button';
import {MatDialogModule} from '@angular/material/dialog';
import { MatStepperModule } from '@angular/material/stepper';
import { AddCameraComponent } from './add-camera/add-camera.component';
// import { EditCameraComponent } from './edit-camera/edit-camera.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {MatRadioModule} from '@angular/material/radio';
import {MatExpansionModule} from '@angular/material/expansion';
import { CameraMonitorComponent } from './camera-monitor/camera-monitor.component';
import { CountingLineDialogComponent } from './counting-line-dialog/counting-line-dialog.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {MatSliderModule} from '@angular/material/slider';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTreeModule } from '@angular/material/tree';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';

@NgModule({
  
  declarations: [
    CameraconfigComponent,
    AddCameraComponent,
    // EditCameraComponent,
    CameraMonitorComponent,
    CountingLineDialogComponent,
  ],
  imports: [
    CommonModule,
    CameraSensorRoutingModule,
    SharedModule,
    MatTableModule,
    MatSidenavModule,
    MatMenuModule,
    MatIconModule,
    MatTooltipModule,
    MatButtonModule,
    MatDialogModule,
    FormsModule,
    ReactiveFormsModule,
    MatRadioModule,
    MatExpansionModule,
    MatProgressSpinnerModule,
    MatSliderModule,
    MatTabsModule,
    MatStepperModule,
    MatTreeModule,
    MatCheckboxModule,
    MatInputModule,
    MatFormFieldModule
  ]
})
export class CameraSensorModule { }
