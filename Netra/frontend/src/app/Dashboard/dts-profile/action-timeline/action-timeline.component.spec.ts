import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActionTimelineComponent } from './action-timeline.component';

describe('ActionTimelineComponent', () => {
  let component: ActionTimelineComponent;
  let fixture: ComponentFixture<ActionTimelineComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ActionTimelineComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActionTimelineComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
