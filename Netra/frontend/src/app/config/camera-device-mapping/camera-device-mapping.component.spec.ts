import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CameraDeviceMappingComponent } from './camera-device-mapping.component';

describe('CameraDeviceMappingComponent', () => {
  let component: CameraDeviceMappingComponent;
  let fixture: ComponentFixture<CameraDeviceMappingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CameraDeviceMappingComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CameraDeviceMappingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
