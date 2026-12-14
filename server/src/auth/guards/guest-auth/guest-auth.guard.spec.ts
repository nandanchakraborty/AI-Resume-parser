import { ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import { AuthService } from '../../auth.service';
import { GuestAuthGuard } from './guest-auth.guard';

describe('GuestAuthGuard', () => {
  let guard: GuestAuthGuard;
  const guestSession = { id: 'guest-session-id' };
  const authServiceMock = {
    validateGuestSession: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GuestAuthGuard,
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compile();

    guard = module.get<GuestAuthGuard>(GuestAuthGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('attaches the validated guest session to the request', async () => {
    authServiceMock.validateGuestSession.mockResolvedValue(guestSession);
    const request = {
      cookies: { guest_session: 'guest-token' },
    } as Request & { guestSession?: typeof guestSession };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authServiceMock.validateGuestSession).toHaveBeenCalledWith(
      'guest-token',
    );
    expect(request.guestSession).toBe(guestSession);
  });
});
