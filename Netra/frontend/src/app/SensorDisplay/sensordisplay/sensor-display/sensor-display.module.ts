import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { SensorDisplayRoutingModule } from './sensor-display-routing.module';
import { RoomDisplayComponent } from './room-display/room-display.component';
import { SharedModule } from 'src/app/Shared/shared/shared.module';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { RoomviewComponent } from './roomview/roomview.component';
import {MatDialogModule} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon'
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RoomdialogComponent } from './roomdialog/roomdialog.component'; 
import {MatTabsModule} from '@angular/material/tabs';
import { RoomViewTabComponent } from './room-view-tab/room-view-tab.component';
import {MatCardModule} from '@angular/material/card';
import { RoomLayoutComponent } from './room-layout/room-layout.component';
import { DragDropModule } from '@angular/cdk/drag-drop';
import {MatTooltipModule} from '@angular/material/tooltip';
@NgModule({
  declarations: [
    RoomDisplayComponent,
    RoomviewComponent,
    RoomdialogComponent,
    RoomViewTabComponent,
    RoomLayoutComponent
  ],
  imports: [
    CommonModule,
    SensorDisplayRoutingModule,
    SharedModule,
    MatSidenavModule,
    MatTableModule,
    MatPaginatorModule,
    MatDialogModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    MatCardModule,
 DragDropModule ,
 MatTooltipModule

  ]
})
export class SensorDisplayModule { }
