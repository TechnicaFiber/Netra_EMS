import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DtsSidePanelComponent } from './dts-side-panel.component';

describe('DtsSidePanelComponent', () => {
  let component: DtsSidePanelComponent;
  let fixture: ComponentFixture<DtsSidePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DtsSidePanelComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DtsSidePanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
