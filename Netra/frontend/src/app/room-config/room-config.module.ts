import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { RoomConfigRoutingModule } from './room-config-routing.module';
import { RoomlistComponent } from './roomlist/roomlist.component';
import { AddroomComponent } from './addroom/addroom.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {MatTableModule} from '@angular/material/table';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {MatButtonModule} from '@angular/material/button';
import {MatDialogModule} from '@angular/material/dialog';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import {MatStepperModule} from '@angular/material/stepper';
import {MatInputModule} from '@angular/material/input';
import {MatFormFieldModule} from '@angular/material/form-field';
import { AddroomsensorComponent } from './addroomsensor/addroomsensor.component';
import { DtsconfigComponent } from './dtsconfig/dtsconfig.component';

@NgModule({
  declarations: [
    RoomlistComponent,
    AddroomComponent,
    AddroomsensorComponent,
    DtsconfigComponent
  ],
  imports: [
    CommonModule,
    RoomConfigRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    MatStepperModule,
    MatInputModule,
    MatFormFieldModule,
    MatTableModule,
    MatMenuModule,
    MatIconModule,
    MatTooltipModule,
    MatButtonModule,
    MatDialogModule,
    MatSidenavModule,
    SharedModule,
  ]
})
export class RoomConfigModule { }
