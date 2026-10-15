import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddSubZoneComponent } from './add-sub-zone.component';

describe('AddSubZoneComponent', () => {
  let component: AddSubZoneComponent;
  let fixture: ComponentFixture<AddSubZoneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddSubZoneComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddSubZoneComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
