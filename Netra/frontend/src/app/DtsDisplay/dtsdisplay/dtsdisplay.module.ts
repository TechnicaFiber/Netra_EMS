import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DtsdisplayRoutingModule } from './dtsdisplay-routing.module';
import { DtsDisplayComponent } from './dts-display/dts-display.component';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTableModule } from '@angular/material/table';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import { MatTooltipModule } from '@angular/material/tooltip';

@NgModule({
  declarations: [
    DtsDisplayComponent
  ],
  imports: [
    CommonModule,
    DtsdisplayRoutingModule,
    SharedModule,
    MatSidenavModule,
    MatTableModule,
    MatPaginatorModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTooltipModule
  ]
})
export class DtsdisplayModule { }
