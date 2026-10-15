import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StaticLabelComponent } from './static-label.component';

describe('StaticLabelComponent', () => {
  let component: StaticLabelComponent;
  let fixture: ComponentFixture<StaticLabelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ StaticLabelComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StaticLabelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
