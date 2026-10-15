import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DropDownContentsComponent } from './drop-down-contents.component';

describe('DropDownContentsComponent', () => {
  let component: DropDownContentsComponent;
  let fixture: ComponentFixture<DropDownContentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DropDownContentsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DropDownContentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
