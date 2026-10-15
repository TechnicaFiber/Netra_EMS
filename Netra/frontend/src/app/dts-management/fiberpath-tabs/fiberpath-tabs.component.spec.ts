import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FiberpathTabsComponent } from './fiberpath-tabs.component';

describe('FiberpathTabsComponent', () => {
  let component: FiberpathTabsComponent;
  let fixture: ComponentFixture<FiberpathTabsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FiberpathTabsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FiberpathTabsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
