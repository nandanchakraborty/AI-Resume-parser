import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import type { Request, Response } from 'express';

describe('AuthController', () => {
  let controller: AuthController;
  const authServiceMock = {
    createGuestSession: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('creates a guest session when the request has no session cookie', async () => {
    authServiceMock.createGuestSession.mockResolvedValue('new-token');
    const setCookie = jest.fn();
    const response = { cookie: setCookie } as unknown as Response;

    await controller.createGuest({ cookies: {} } as Request, response);

    expect(authServiceMock.createGuestSession).toHaveBeenCalledTimes(1);
    expect(setCookie).toHaveBeenCalledWith(
      'guest_session',
      'new-token',
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('does not replace an existing guest session cookie', async () => {
    const setCookie = jest.fn();
    const response = { cookie: setCookie } as unknown as Response;

    await controller.createGuest(
      { cookies: { guest_session: 'existing-token' } } as Request,
      response,
    );

    expect(authServiceMock.createGuestSession).not.toHaveBeenCalled();
    expect(setCookie).not.toHaveBeenCalled();
  });
});
