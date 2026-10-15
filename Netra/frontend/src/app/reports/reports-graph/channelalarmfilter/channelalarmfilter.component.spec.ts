import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChannelalarmfilterComponent } from './channelalarmfilter.component';

describe('ChannelalarmfilterComponent', () => {
  let component: ChannelalarmfilterComponent;
  let fixture: ComponentFixture<ChannelalarmfilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ChannelalarmfilterComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChannelalarmfilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
