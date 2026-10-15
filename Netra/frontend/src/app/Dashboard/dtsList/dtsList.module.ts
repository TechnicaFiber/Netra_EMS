import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DtsListRoutingModule } from './dtsList-routing.module';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import { FloorimageComponent } from './floorimage/floorimage.component';
import { MatDialogModule } from '@angular/material/dialog';
import { DtsListParentComponent } from './dts-list-parent/dts-list-parent.component';
import { MatSidenavModule } from '@angular/material/sidenav';
import { DtslistComponent } from './dtslist/dtslist.component';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DtsdetailsComponent } from './dtsdetails/dtsdetails.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
// import { AlarminfoComponent } from './alarminfo/alarminfo.component';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import {MatStepperModule} from '@angular/material/stepper';
import { MatTreeModule } from '@angular/material/tree';
import {MatDatepickerModule} from '@angular/material/datepicker';
import { MatPaginatorModule } from '@angular/material/paginator';
import { ZoneImageComponent } from './zone-image/zone-image.component';
import { ResetallComponent } from './resetall/resetall.component';
import { MuteComponent } from './mute/mute.component';
import { AlarmDataComponent } from './alarm-data/alarm-data.component';
import { SensorDetailsComponent } from './sensor-details/sensor-details.component';
import { MatExpansionModule } from '@angular/material/expansion';
@NgModule({
  declarations: [
    FloorimageComponent,
    DtsListParentComponent,
    DtslistComponent,
    DtsdetailsComponent,
    ZoneImageComponent,
    ResetallComponent,
    MuteComponent,
    AlarmDataComponent,
    SensorDetailsComponent,

  ],
  imports: [
    CommonModule,
    MatDialogModule,
    DtsListRoutingModule ,
     SharedModule,
     MatSidenavModule,
     MatTableModule,MatTooltipModule,
     ReactiveFormsModule,MatMenuModule,
     MatIconModule,
     FormsModule,MatStepperModule,
     MatDatepickerModule, 
     MatPaginatorModule,
     MatTreeModule,
     MatExpansionModule
  ]
})
export class DtsListModule { }
