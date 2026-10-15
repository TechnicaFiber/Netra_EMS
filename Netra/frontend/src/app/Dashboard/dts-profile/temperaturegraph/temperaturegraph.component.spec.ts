import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TemperaturegraphComponent } from './temperaturegraph.component';

describe('TemperaturegraphComponent', () => {
  let component: TemperaturegraphComponent;
  let fixture: ComponentFixture<TemperaturegraphComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ TemperaturegraphComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TemperaturegraphComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
