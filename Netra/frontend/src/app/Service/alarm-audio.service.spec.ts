import { TestBed } from '@angular/core/testing';

import { AlarmAudioService } from './alarm-audio.service';

describe('AlarmAudioService', () => {
  let service: AlarmAudioService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AlarmAudioService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
