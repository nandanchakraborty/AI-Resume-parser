import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const transactionMock = {
    user: {
      upsert: jest.fn(),
    },
    account: {
      create: jest.fn(),
    },
  };
  const prismaMock = {
    guestSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
    account: {
      findUnique: jest.fn(),
    },
    user: {
      update: jest.fn(),
    },
    $transaction: jest.fn(
      async (
        callback: (transaction: typeof transactionMock) => Promise<unknown>,
      ) => callback(transactionMock),
    ),
  };
  const originalEnvironment = {
    githubClientId: process.env.GITHUB_CLIENT_ID,
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET,
    githubCallbackUrl: process.env.GITHUB_CALLBACK_URL,
    sessionSecret: process.env.SESSION_SECRET,
  };

  beforeEach(async () => {
    prismaMock.guestSession.create.mockReset();
    prismaMock.guestSession.findUnique.mockReset();
    prismaMock.account.findUnique.mockReset();
    prismaMock.user.update.mockReset();
    transactionMock.user.upsert.mockReset();
    transactionMock.account.create.mockReset();
    prismaMock.$transaction.mockClear();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    for (const [key, value] of Object.entries({
      GITHUB_CLIENT_ID: originalEnvironment.githubClientId,
      GITHUB_CLIENT_SECRET: originalEnvironment.githubClientSecret,
      GITHUB_CALLBACK_URL: originalEnvironment.githubCallbackUrl,
      SESSION_SECRET: originalEnvironment.sessionSecret,
    })) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('waits for the guest session to persist before returning its token', async () => {
    let finishCreate!: () => void;
    const createPromise = new Promise<void>((resolve) => {
      finishCreate = resolve;
    });
    prismaMock.guestSession.create.mockReturnValue(createPromise);

    let resolved = false;
    const tokenPromise = service.createGuestSession().then((token) => {
      resolved = true;
      return token;
    });

    await Promise.resolve();
    expect(resolved).toBe(false);

    finishCreate();
    const token = await tokenPromise;

    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(prismaMock.guestSession.create).toHaveBeenCalledWith({
      data: {
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      },
    });
  });

  it('reports an exhausted but unexpired guest session', async () => {
    prismaMock.guestSession.findUnique.mockResolvedValue({
      parseCount: 1,
      expiresAt: new Date(Date.now() + 60_000),
    });

    await expect(service.getGuestSessionStatus('guest-token')).resolves.toEqual(
      {
        parseCount: 1,
        limitReached: true,
      },
    );
  });

  it('builds a GitHub authorization URL with the configured callback and state', () => {
    process.env.GITHUB_CLIENT_ID = 'github-client-id';
    process.env.GITHUB_CALLBACK_URL =
      'http://localhost:3000/auth/github/callback';

    const url = new URL(service.getGitHubAuthorizationUrl('csrf-state'));

    expect(url.origin + url.pathname).toBe(
      'https://github.com/login/oauth/authorize',
    );
    expect(url.searchParams.get('client_id')).toBe('github-client-id');
    expect(url.searchParams.get('redirect_uri')).toBe(
      'http://localhost:3000/auth/github/callback',
    );
    expect(url.searchParams.get('scope')).toBe('read:user user:email');
    expect(url.searchParams.get('state')).toBe('csrf-state');
  });

  it('signs in with a verified primary GitHub email and links the provider account', async () => {
    process.env.GITHUB_CLIENT_ID = 'github-client-id';
    process.env.GITHUB_CLIENT_SECRET = 'github-client-secret';
    process.env.GITHUB_CALLBACK_URL =
      'http://localhost:3000/auth/github/callback';
    process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-chars';
    prismaMock.account.findUnique.mockResolvedValue(null);
    transactionMock.user.upsert.mockResolvedValue({
      id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
    });

    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'github-access-token' })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 123, login: 'test-user', name: 'Test User' }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              email: 'test@example.com',
              primary: true,
              verified: true,
            },
          ]),
        ),
      );

    const result = await service.signInWithGitHub('authorization-code');

    expect(result.user).toEqual({
      id: 'user-id',
      name: 'Test User',
      email: 'test@example.com',
    });
    expect(result.sessionToken).toContain('.');
    expect(transactionMock.account.create).toHaveBeenCalledWith({
      data: {
        provider: 'GITHUB',
        providerAccountId: '123',
        userId: 'user-id',
      },
    });
    expect(fetch).toHaveBeenNthCalledWith(
      3,
      'https://api.github.com/user/emails',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer github-access-token',
        }),
      }),
    );
  });

  it('rejects GitHub accounts without a verified primary email', async () => {
    process.env.GITHUB_CLIENT_ID = 'github-client-id';
    process.env.GITHUB_CLIENT_SECRET = 'github-client-secret';

    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ access_token: 'github-access-token' })),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 123, login: 'test-user', name: null }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              email: 'test@example.com',
              primary: true,
              verified: false,
            },
          ]),
        ),
      );

    await expect(
      service.signInWithGitHub('authorization-code'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prismaMock.account.findUnique).not.toHaveBeenCalled();
  });
});
