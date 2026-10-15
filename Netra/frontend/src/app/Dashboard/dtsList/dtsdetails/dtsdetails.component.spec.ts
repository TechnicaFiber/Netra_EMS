import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsdetailsComponent } from './dtsdetails.component';

describe('DtsdetailsComponent', () => {
  let component: DtsdetailsComponent;
  let fixture: ComponentFixture<DtsdetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsdetailsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsdetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
