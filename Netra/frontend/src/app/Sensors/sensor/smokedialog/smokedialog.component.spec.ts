import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SmokedialogComponent } from './smokedialog.component';

describe('SmokedialogComponent', () => {
  let component: SmokedialogComponent;
  let fixture: ComponentFixture<SmokedialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SmokedialogComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SmokedialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
