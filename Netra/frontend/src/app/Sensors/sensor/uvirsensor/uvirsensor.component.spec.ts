import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UvirsensorComponent } from './uvirsensor.component';

describe('UvirsensorComponent', () => {
  let component: UvirsensorComponent;
  let fixture: ComponentFixture<UvirsensorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UvirsensorComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UvirsensorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
