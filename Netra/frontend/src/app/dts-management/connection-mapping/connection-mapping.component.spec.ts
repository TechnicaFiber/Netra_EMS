import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConnectionMappingComponent } from './connection-mapping.component';

describe('ConnectionMappingComponent', () => {
  let component: ConnectionMappingComponent;
  let fixture: ComponentFixture<ConnectionMappingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ConnectionMappingComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ConnectionMappingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
