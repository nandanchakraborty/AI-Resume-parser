import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import type { Request, Response } from 'express';
import { BadRequestException } from '@nestjs/common';

describe('AuthController', () => {
  let controller: AuthController;
  const authServiceMock = {
    createGuestSession: jest.fn(),
    getGitHubAuthorizationUrl: jest.fn(),
    signInWithGitHub: jest.fn(),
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

  it('starts GitHub sign-in with a state cookie and redirects to GitHub', () => {
    authServiceMock.getGitHubAuthorizationUrl.mockReturnValue(
      'https://github.com/login/oauth/authorize',
    );
    const cookie = jest.fn();
    const redirect = jest.fn();
    const response = { cookie, redirect } as unknown as Response;

    controller.github(response);

    expect(cookie).toHaveBeenCalledWith(
      'github_oauth_state',
      expect.stringMatching(/^[a-f0-9]{64}$/),
      expect.objectContaining({ httpOnly: true }),
    );
    expect(authServiceMock.getGitHubAuthorizationUrl).toHaveBeenCalledWith(
      cookie.mock.calls[0][1],
    );
    expect(redirect).toHaveBeenCalledWith(
      'https://github.com/login/oauth/authorize',
    );
  });

  it('rejects a GitHub callback when its state does not match the cookie', async () => {
    await expect(
      controller.githubCallback(
        'authorization-code',
        'forged-state',
        { cookies: { github_oauth_state: 'expected-state' } } as Request,
        {} as Response,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(authServiceMock.signInWithGitHub).not.toHaveBeenCalled();
  });
});
