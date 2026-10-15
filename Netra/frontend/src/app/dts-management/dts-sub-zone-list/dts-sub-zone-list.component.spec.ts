import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsSubZoneListComponent } from './dts-sub-zone-list.component';

describe('DtsSubZoneListComponent', () => {
  let component: DtsSubZoneListComponent;
  let fixture: ComponentFixture<DtsSubZoneListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsSubZoneListComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsSubZoneListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
