import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { DtsManagementRoutingModule } from './dts-management-routing.module';
import { SharedModule } from '../Shared/shared/shared.module';
import { MatTableModule } from '@angular/material/table';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogModule } from '@angular/material/dialog';
import { AddDtsComponent } from './add-dts/add-dts.component';
import { AddChannelComponent } from './add-channel/add-channel.component';
import { AddZoneComponent } from './add-zone/add-zone.component';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ReactiveFormsModule } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { AddSubZoneComponent } from './add-sub-zone/add-sub-zone.component'
import { MatOptionModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { DtsListComponent } from './dts-list/dts-list.component';
import { DtsChannelListComponent } from './dts-channel-list/dts-channel-list.component';
import { DtsZoneListComponent } from './dts-zone-list/dts-zone-list.component';
import { DtsSubZoneListComponent } from './dts-sub-zone-list/dts-sub-zone-list.component';
import { FiberpathDrawingComponent } from './fiberpath-drawing/fiberpath-drawing.component';
import { FiberpathTabsComponent } from './fiberpath-tabs/fiberpath-tabs.component';
import {MatTabsModule} from '@angular/material/tabs';
import {MatCardModule} from '@angular/material/card';
import { InoutComponent } from './inout/inout.component';
import { AddImageComponent } from './add-image/add-image.component';
import { MatTreeModule } from '@angular/material/tree';
import { MatButtonModule } from '@angular/material/button';
import { LineNameInputComponentComponent } from './line-name-input-component/line-name-input-component.component';
import { ConnectionMappingComponent } from './connection-mapping/connection-mapping.component';
import { PointDetailsComponent } from './point-details/point-details.component';
import { MatStepperModule } from '@angular/material/stepper';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { SensorNamesComponent } from './sensor-names/sensor-names.component';
import { StaticLabelComponent } from './static-label/static-label.component';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LoadConfigurationComponent } from './load-configuration/load-configuration.component';
@NgModule({
  declarations: [
    AddDtsComponent,
    AddChannelComponent,
    AddZoneComponent,
    AddSubZoneComponent,
    DtsListComponent,
    DtsChannelListComponent,
    DtsZoneListComponent,
    DtsSubZoneListComponent,
    FiberpathDrawingComponent,
    FiberpathTabsComponent,
    InoutComponent,
    AddImageComponent,
    LineNameInputComponentComponent,
    ConnectionMappingComponent,
    PointDetailsComponent,
    SensorNamesComponent,
    StaticLabelComponent,
    LoadConfigurationComponent,
  ],
  imports: [
    CommonModule,
    DtsManagementRoutingModule,
    SharedModule,
    MatTableModule,
    MatSidenavModule,
    MatMenuModule,
    MatIconModule,
    MatDialogModule,
    MatProgressBarModule,
    ReactiveFormsModule,
    FormsModule,
    MatOptionModule,
    MatSelectModule,
    MatTabsModule,
    MatCardModule,
    MatTreeModule,
    MatButtonModule,
    MatStepperModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatTooltipModule

  ]
})
export class DtsManagementModule { }
