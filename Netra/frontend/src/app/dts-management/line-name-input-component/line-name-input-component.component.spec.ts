import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LineNameInputComponentComponent } from './line-name-input-component.component';

describe('LineNameInputComponentComponent', () => {
  let component: LineNameInputComponentComponent;
  let fixture: ComponentFixture<LineNameInputComponentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LineNameInputComponentComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LineNameInputComponentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
