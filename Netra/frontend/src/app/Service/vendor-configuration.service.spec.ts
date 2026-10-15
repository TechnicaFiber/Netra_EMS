import { TestBed } from '@angular/core/testing';

import { VendorConfigurationService } from './vendor-configuration.service';

describe('VendorConfigurationService', () => {
  let service: VendorConfigurationService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VendorConfigurationService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
