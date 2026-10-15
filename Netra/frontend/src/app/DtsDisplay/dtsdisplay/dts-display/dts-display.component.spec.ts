import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsDisplayComponent } from './dts-display.component';

describe('DtsDisplayComponent', () => {
  let component: DtsDisplayComponent;
  let fixture: ComponentFixture<DtsDisplayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsDisplayComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsDisplayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
