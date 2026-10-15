import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoryalarmComponent } from './historyalarm.component';

describe('HistoryalarmComponent', () => {
  let component: HistoryalarmComponent;
  let fixture: ComponentFixture<HistoryalarmComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ HistoryalarmComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoryalarmComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
