import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SensorRoutingModule } from './sensor-routing.module';
import { SensortypeComponent } from './sensortype/sensortype.component';
// import { AddsensortypeComponent } from './humiditysensordialog/addsensortype.component';
import { AddsensortypeComponent } from './addsensortype/addsensortype.component';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import {MatTableModule} from '@angular/material/table';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatButtonModule} from '@angular/material/button';
import {MatDialogModule} from '@angular/material/dialog';
import { SmokesensorComponent } from './smokesensor/smokesensor.component';
import { SmokedialogComponent } from './smokedialog/smokedialog.component';
import { UvirsensorComponent } from './uvirsensor/uvirsensor.component';
import { UvirdialogComponent } from './uvirdialog/uvirdialog.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { EditSensorComponent } from './edit-sensor/edit-sensor.component';
import {MatTreeModule} from '@angular/material/tree';
import { ControlpanelComponent } from './controlpanel/controlpanel.component';
import { MatSortModule } from '@angular/material/sort';
import { AddPanelComponent } from './add-panel/add-panel.component';
import { MatStepperModule } from '@angular/material/stepper';
import { AddDeviceComponent } from './add-device/add-device.component';
import {MatFormFieldModule} from '@angular/material/form-field';
import {MatSelectModule} from '@angular/material/select';
import { HooterComponent } from './hooter/hooter.component';
import { UpdateHooterComponent } from './update-hooter/update-hooter.component';


@NgModule({
  declarations: [
    SensortypeComponent,
    AddsensortypeComponent,
    SmokesensorComponent,
    SmokedialogComponent,
    UvirsensorComponent,
    UvirdialogComponent,
    EditSensorComponent,
    ControlpanelComponent,
    AddPanelComponent,
    AddDeviceComponent,
    HooterComponent,
    UpdateHooterComponent,
  ],
  imports: [
    CommonModule,
    SensorRoutingModule,
    SharedModule,
    MatDialogModule,
MatTableModule,
MatIconModule,
MatMenuModule,
MatSidenavModule,
MatTooltipModule,
MatButtonModule,
FormsModule,
ReactiveFormsModule,
MatTreeModule,
MatSortModule,
MatStepperModule,
MatFormFieldModule,
MatSelectModule
  ]
})
export class SensorModule { }
