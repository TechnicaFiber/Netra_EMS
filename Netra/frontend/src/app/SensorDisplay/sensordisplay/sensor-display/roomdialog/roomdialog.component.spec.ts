import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RoomdialogComponent } from './roomdialog.component';

describe('RoomdialogComponent', () => {
  let component: RoomdialogComponent;
  let fixture: ComponentFixture<RoomdialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RoomdialogComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RoomdialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
