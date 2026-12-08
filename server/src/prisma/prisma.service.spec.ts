import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  let prismaService: PrismaService;

  beforeEach(() => {
    prismaService = new PrismaService(
      new ConfigService({
        DATABASE_URL:
          'postgresql://USER:PASSWORD@localhost:5432/resumeiq?schema=public',
      }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('connects when the Nest module initializes', async () => {
    const connect = jest
      .spyOn(prismaService, '$connect')
      .mockResolvedValue(undefined);

    await prismaService.onModuleInit();

    expect(connect).toHaveBeenCalledTimes(1);
  });

  it('fails module initialization when the database connection fails', async () => {
    const error = new Error('Database unavailable');
    jest.spyOn(prismaService, '$connect').mockRejectedValue(error);

    await expect(prismaService.onModuleInit()).rejects.toBe(error);
  });

  it('disconnects when the Nest module shuts down', async () => {
    const disconnect = jest
      .spyOn(prismaService, '$disconnect')
      .mockResolvedValue(undefined);

    await prismaService.onModuleDestroy();

    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
