import { TestBed } from '@angular/core/testing';

import { RoomtableService } from './roomtable.service';

describe('RoomtableService', () => {
  let service: RoomtableService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(RoomtableService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
