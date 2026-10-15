import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChannelalarmstatusComponent } from './channelalarmstatus.component';

describe('ChannelalarmstatusComponent', () => {
  let component: ChannelalarmstatusComponent;
  let fixture: ComponentFixture<ChannelalarmstatusComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ChannelalarmstatusComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChannelalarmstatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
