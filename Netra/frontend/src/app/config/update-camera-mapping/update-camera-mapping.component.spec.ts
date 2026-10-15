import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpdateCameraMappingComponent } from './update-camera-mapping.component';

describe('UpdateCameraMappingComponent', () => {
  let component: UpdateCameraMappingComponent;
  let fixture: ComponentFixture<UpdateCameraMappingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UpdateCameraMappingComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpdateCameraMappingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
