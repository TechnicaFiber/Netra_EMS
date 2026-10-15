import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ZoneconfigComponent } from './zoneconfig.component';

describe('ZoneconfigComponent', () => {
  let component: ZoneconfigComponent;
  let fixture: ComponentFixture<ZoneconfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ZoneconfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ZoneconfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
