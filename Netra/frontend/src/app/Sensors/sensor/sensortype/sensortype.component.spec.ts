import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SensortypeComponent } from './sensortype.component';

describe('SensortypeComponent', () => {
  let component: SensortypeComponent;
  let fixture: ComponentFixture<SensortypeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SensortypeComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SensortypeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
