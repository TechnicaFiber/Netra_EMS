import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SmokesensorComponent } from './smokesensor.component';

describe('SmokesensorComponent', () => {
  let component: SmokesensorComponent;
  let fixture: ComponentFixture<SmokesensorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ SmokesensorComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SmokesensorComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
