import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ZonealarmfilterComponent } from './zonealarmfilter.component';

describe('ZonealarmfilterComponent', () => {
  let component: ZonealarmfilterComponent;
  let fixture: ComponentFixture<ZonealarmfilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ZonealarmfilterComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ZonealarmfilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
