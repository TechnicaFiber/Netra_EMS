import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UvirdialogComponent } from './uvirdialog.component';

describe('UvirdialogComponent', () => {
  let component: UvirdialogComponent;
  let fixture: ComponentFixture<UvirdialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UvirdialogComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UvirdialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
