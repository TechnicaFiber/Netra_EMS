import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UpdateHooterComponent } from './update-hooter.component';

describe('UpdateHooterComponent', () => {
  let component: UpdateHooterComponent;
  let fixture: ComponentFixture<UpdateHooterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UpdateHooterComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UpdateHooterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
