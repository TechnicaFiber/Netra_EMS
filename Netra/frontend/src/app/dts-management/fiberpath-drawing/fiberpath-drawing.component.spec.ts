import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FiberpathDrawingComponent } from './fiberpath-drawing.component';

describe('FiberpathDrawingComponent', () => {
  let component: FiberpathDrawingComponent;
  let fixture: ComponentFixture<FiberpathDrawingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FiberpathDrawingComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FiberpathDrawingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
