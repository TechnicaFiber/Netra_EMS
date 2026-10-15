import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UserrestpasswordComponent } from './userrestpassword.component';

describe('UserrestpasswordComponent', () => {
  let component: UserrestpasswordComponent;
  let fixture: ComponentFixture<UserrestpasswordComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UserrestpasswordComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UserrestpasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
