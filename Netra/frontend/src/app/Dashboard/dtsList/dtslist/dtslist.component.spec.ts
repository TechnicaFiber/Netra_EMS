import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtslistComponent } from './dtslist.component';

describe('DtslistComponent', () => {
  let component: DtslistComponent;
  let fixture: ComponentFixture<DtslistComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtslistComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtslistComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
