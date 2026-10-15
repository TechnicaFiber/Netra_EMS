import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlarmDeviceDetailsComponent } from './alarm-device-details.component';

describe('AlarmDeviceDetailsComponent', () => {
  let component: AlarmDeviceDetailsComponent;
  let fixture: ComponentFixture<AlarmDeviceDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AlarmDeviceDetailsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlarmDeviceDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
