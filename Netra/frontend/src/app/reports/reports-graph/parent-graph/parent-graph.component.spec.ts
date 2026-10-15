import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ParentGraphComponent } from './parent-graph.component';

describe('ParentGraphComponent', () => {
  let component: ParentGraphComponent;
  let fixture: ComponentFixture<ParentGraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ParentGraphComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ParentGraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
