import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlarmgraphComponent } from './alarmgraph.component';

describe('AlarmgraphComponent', () => {
  let component: AlarmgraphComponent;
  let fixture: ComponentFixture<AlarmgraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AlarmgraphComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlarmgraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
