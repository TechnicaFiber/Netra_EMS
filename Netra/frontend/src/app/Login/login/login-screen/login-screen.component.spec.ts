import { ComponentFixture, TestBed } from '@angular/core/testing';

// import { LoginScreenComponent } from './login-screen.component';
import { LoginscreenComponent } from './login-screen.component';

describe('LoginScreenComponent', () => {
  let component: LoginscreenComponent;
  let fixture: ComponentFixture<LoginscreenComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ LoginscreenComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LoginscreenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
