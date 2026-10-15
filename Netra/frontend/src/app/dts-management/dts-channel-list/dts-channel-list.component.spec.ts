import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsChannelListComponent } from './dts-channel-list.component';

describe('DtsChannelListComponent', () => {
  let component: DtsChannelListComponent;
  let fixture: ComponentFixture<DtsChannelListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsChannelListComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsChannelListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
