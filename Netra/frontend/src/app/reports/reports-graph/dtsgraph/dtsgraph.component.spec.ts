import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DTSgraphComponent } from './dtsgraph.component';

describe('DTSgraphComponent', () => {
  let component: DTSgraphComponent;
  let fixture: ComponentFixture<DTSgraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DTSgraphComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DTSgraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
