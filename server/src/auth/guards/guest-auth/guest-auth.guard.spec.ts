import { GuestAuthGuard } from './guest-auth.guard';

describe('GuestAuthGuard', () => {
  it('should be defined', () => {
    expect(new GuestAuthGuard()).toBeDefined();
  });
});
