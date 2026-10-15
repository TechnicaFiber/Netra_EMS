import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtslogoComponent } from './dtslogo.component';

describe('DtslogoComponent', () => {
  let component: DtslogoComponent;
  let fixture: ComponentFixture<DtslogoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtslogoComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtslogoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
