import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PanelconfigComponent } from './panelconfig.component';

describe('PanelconfigComponent', () => {
  let component: PanelconfigComponent;
  let fixture: ComponentFixture<PanelconfigComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PanelconfigComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PanelconfigComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
