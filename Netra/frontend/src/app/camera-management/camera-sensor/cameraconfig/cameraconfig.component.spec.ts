import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CameraconfigComponent } from './cameraconfig.component';

describe('CameraconfigComponent', () => {
  let component: CameraconfigComponent;
  let fixture: ComponentFixture<CameraconfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CameraconfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CameraconfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
