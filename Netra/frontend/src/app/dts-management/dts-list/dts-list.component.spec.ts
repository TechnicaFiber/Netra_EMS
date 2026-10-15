import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsListComponent } from './dts-list.component';

describe('DtsListComponent', () => {
  let component: DtsListComponent;
  let fixture: ComponentFixture<DtsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsListComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
