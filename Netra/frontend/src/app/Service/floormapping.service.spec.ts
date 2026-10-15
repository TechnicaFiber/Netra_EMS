import { TestBed } from '@angular/core/testing';

import { FloormappingService } from './floormapping.service';

describe('FloormappingService', () => {
  let service: FloormappingService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FloormappingService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
