import { TestBed } from '@angular/core/testing';

import { PopupstateService } from './popupstate.service';

describe('PopupstateService', () => {
  let service: PopupstateService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PopupstateService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
