import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ZonealarmstatusComponent } from './zonealarmstatus.component';

describe('ZonealarmstatusComponent', () => {
  let component: ZonealarmstatusComponent;
  let fixture: ComponentFixture<ZonealarmstatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ZonealarmstatusComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ZonealarmstatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
