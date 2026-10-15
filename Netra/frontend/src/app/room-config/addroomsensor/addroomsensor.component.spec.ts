import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddroomsensorComponent } from './addroomsensor.component';

describe('AddroomsensorComponent', () => {
  let component: AddroomsensorComponent;
  let fixture: ComponentFixture<AddroomsensorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddroomsensorComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddroomsensorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
