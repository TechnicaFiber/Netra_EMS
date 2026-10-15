import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsListParentComponent } from './dts-list-parent.component';

describe('DtsListParentComponent', () => {
  let component: DtsListParentComponent;
  let fixture: ComponentFixture<DtsListParentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsListParentComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsListParentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
