import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AlarmpieComponent } from './alarmpie.component';

describe('AlarmpieComponent', () => {
  let component: AlarmpieComponent;
  let fixture: ComponentFixture<AlarmpieComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AlarmpieComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AlarmpieComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
