import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResetallComponent } from './resetall.component';

describe('ResetallComponent', () => {
  let component: ResetallComponent;
  let fixture: ComponentFixture<ResetallComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ResetallComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ResetallComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
