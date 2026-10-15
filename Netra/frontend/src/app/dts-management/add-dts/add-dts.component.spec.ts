import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddDtsComponent } from './add-dts.component';

describe('AddDtsComponent', () => {
  let component: AddDtsComponent;
  let fixture: ComponentFixture<AddDtsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddDtsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddDtsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
