import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsconfigComponent } from './dtsconfig.component';

describe('DtsconfigComponent', () => {
  let component: DtsconfigComponent;
  let fixture: ComponentFixture<DtsconfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsconfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsconfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
