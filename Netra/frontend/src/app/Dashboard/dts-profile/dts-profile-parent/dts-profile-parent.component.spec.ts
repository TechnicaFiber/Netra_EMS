import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsProfileParentComponent } from './dts-profile-parent.component';

describe('DtsProfileParentComponent', () => {
  let component: DtsProfileParentComponent;
  let fixture: ComponentFixture<DtsProfileParentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsProfileParentComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsProfileParentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
