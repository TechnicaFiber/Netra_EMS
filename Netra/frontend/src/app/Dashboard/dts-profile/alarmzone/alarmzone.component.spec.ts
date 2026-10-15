import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlarmzoneComponent } from './alarmzone.component';

describe('AlarmzoneComponent', () => {
  let component: AlarmzoneComponent;
  let fixture: ComponentFixture<AlarmzoneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AlarmzoneComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlarmzoneComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
