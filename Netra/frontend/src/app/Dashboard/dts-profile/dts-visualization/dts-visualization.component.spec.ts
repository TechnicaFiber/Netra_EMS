import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsVisualizationComponent } from './dts-visualization.component';

describe('DtsVisualizationComponent', () => {
  let component: DtsVisualizationComponent;
  let fixture: ComponentFixture<DtsVisualizationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsVisualizationComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsVisualizationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
