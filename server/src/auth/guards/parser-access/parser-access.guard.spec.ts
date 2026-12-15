import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { Request } from 'express';
import { AuthService } from '../../auth.service';
import { ParserAccessGuard } from './parser-access.guard';

describe('ParserAccessGuard', () => {
  let guard: ParserAccessGuard;
  const authServiceMock = {
    validateUserSession: jest.fn(),
    validateGuestSession: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ParserAccessGuard,
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compile();

    guard = module.get<ParserAccessGuard>(ParserAccessGuard);
  });

  function createContext(request: Request) {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('allows an authenticated user without requiring a guest session', async () => {
    const user = { id: 'user-id', name: 'User', email: 'user@example.com' };
    const request = {
      cookies: { user_session: 'signed-session' },
    } as Request & {
      user?: { id: string; name: string | null; email: string | null };
    };
    authServiceMock.validateUserSession.mockResolvedValue(user);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);

    expect(authServiceMock.validateGuestSession).not.toHaveBeenCalled();
    expect(request.user).toEqual(user);
  });

  it('blocks guests whose one-parse allowance has been used', async () => {
    const request = { cookies: { guest_session: 'guest-token' } } as Request;
    authServiceMock.validateUserSession.mockResolvedValue(null);
    authServiceMock.validateGuestSession.mockResolvedValue({
      id: 'guest-id',
      parseCount: 1,
    });

    await expect(guard.canActivate(createContext(request))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows a guest before the one-parse allowance is used', async () => {
    const request = {
      cookies: { guest_session: 'guest-token' },
    } as Request & {
      guestSession?: { id: string; parseCount: number };
    };
    const guestSession = { id: 'guest-id', parseCount: 0 };
    authServiceMock.validateUserSession.mockResolvedValue(null);
    authServiceMock.validateGuestSession.mockResolvedValue(guestSession);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);

    expect(request.guestSession).toBe(guestSession);
  });
});
