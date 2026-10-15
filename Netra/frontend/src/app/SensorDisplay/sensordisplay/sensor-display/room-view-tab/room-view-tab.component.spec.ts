import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoomViewTabComponent } from './room-view-tab.component';

describe('RoomViewTabComponent', () => {
  let component: RoomViewTabComponent;
  let fixture: ComponentFixture<RoomViewTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RoomViewTabComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoomViewTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
