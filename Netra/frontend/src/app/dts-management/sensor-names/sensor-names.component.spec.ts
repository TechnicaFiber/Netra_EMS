import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SensorNamesComponent } from './sensor-names.component';

describe('SensorNamesComponent', () => {
  let component: SensorNamesComponent;
  let fixture: ComponentFixture<SensorNamesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SensorNamesComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SensorNamesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
