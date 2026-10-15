import { TestBed } from '@angular/core/testing';

import { RoomconfigService } from './roomconfig.service';

describe('RoomconfigService', () => {
  let service: RoomconfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RoomconfigService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
