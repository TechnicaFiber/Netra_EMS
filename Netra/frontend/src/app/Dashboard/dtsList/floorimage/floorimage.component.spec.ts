import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FloorimageComponent } from './floorimage.component';

describe('FloorimageComponent', () => {
  let component: FloorimageComponent;
  let fixture: ComponentFixture<FloorimageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FloorimageComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FloorimageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
