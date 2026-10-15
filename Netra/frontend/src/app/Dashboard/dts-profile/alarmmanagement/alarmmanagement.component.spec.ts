import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlarmmanagementComponent } from './alarmmanagement.component';

describe('AlarmmanagementComponent', () => {
  let component: AlarmmanagementComponent;
  let fixture: ComponentFixture<AlarmmanagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AlarmmanagementComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlarmmanagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
