import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LiveTempReportComponent } from './live-temp-report.component';

describe('LiveTempReportComponent', () => {
  let component: LiveTempReportComponent;
  let fixture: ComponentFixture<LiveTempReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LiveTempReportComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LiveTempReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
