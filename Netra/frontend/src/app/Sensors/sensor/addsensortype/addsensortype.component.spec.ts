import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddsensortypeComponent } from './addsensortype.component';

describe('AddsensortypeComponent', () => {
  let component: AddsensortypeComponent;
  let fixture: ComponentFixture<AddsensortypeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddsensortypeComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddsensortypeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
