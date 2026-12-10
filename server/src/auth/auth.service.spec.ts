import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  const prismaMock = {
    guestSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    prismaMock.guestSession.create.mockReset();
    prismaMock.guestSession.findUnique.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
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
});
