import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsalarmstatusComponent } from './dtsalarmstatus.component';

describe('DtsalarmstatusComponent', () => {
  let component: DtsalarmstatusComponent;
  let fixture: ComponentFixture<DtsalarmstatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsalarmstatusComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsalarmstatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
