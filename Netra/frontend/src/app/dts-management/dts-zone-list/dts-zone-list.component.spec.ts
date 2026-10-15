import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsZoneListComponent } from './dts-zone-list.component';

describe('DtsZoneListComponent', () => {
  let component: DtsZoneListComponent;
  let fixture: ComponentFixture<DtsZoneListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsZoneListComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsZoneListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
