import { TestBed } from '@angular/core/testing';

import { DtsManagementService } from './dts-management.service';

describe('DtsManagementService', () => {
  let service: DtsManagementService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(DtsManagementService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
