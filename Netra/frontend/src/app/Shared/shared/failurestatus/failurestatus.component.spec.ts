import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FailurestatusComponent } from './failurestatus.component';

describe('FailurestatusComponent', () => {
  let component: FailurestatusComponent;
  let fixture: ComponentFixture<FailurestatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FailurestatusComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FailurestatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
