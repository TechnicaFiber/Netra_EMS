import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddpanelconfigComponent } from './addpanelconfig.component';

describe('AddpanelconfigComponent', () => {
  let component: AddpanelconfigComponent;
  let fixture: ComponentFixture<AddpanelconfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddpanelconfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddpanelconfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
