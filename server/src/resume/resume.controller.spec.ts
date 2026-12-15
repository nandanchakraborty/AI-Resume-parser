import { Test, TestingModule } from '@nestjs/testing';
import { AsyncLocalStorage } from 'async_hooks';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service';
import { ParserAccessGuard } from '../auth/guards/parser-access/parser-access.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ResumeJobService } from './resume-job.service';
import { ResumeService } from './resume.service';
import { ResumeController } from './resume.controller';

describe('ResumeController', () => {
  let controller: ResumeController;
  const resumeServiceMock = {
    saveResume: jest.fn(),
  };
  const resumeJobServiceMock = {
    createJob: jest.fn(),
  };
  const prismaMock = {
    guestSession: {
      update: jest.fn(),
    },
  };
  const asyncLocalStorageMock = {
    exit: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ResumeController],
      providers: [
        ParserAccessGuard,
        {
          provide: AuthService,
          useValue: {
            validateUserSession: jest.fn(),
            validateGuestSession: jest.fn(),
          },
        },
        { provide: ResumeService, useValue: resumeServiceMock },
        { provide: ResumeJobService, useValue: resumeJobServiceMock },
        { provide: PrismaService, useValue: prismaMock },
        {
          provide: AsyncLocalStorage,
          useValue: asyncLocalStorageMock,
        },
      ],
    }).compile();

    controller = module.get<ResumeController>(ResumeController);
  });

  it('saves an authenticated upload under its user and starts a job', async () => {
    const file = {
      buffer: Buffer.from('resume'),
      originalname: 'resume.pdf',
    } as Express.Multer.File;
    resumeServiceMock.saveResume.mockResolvedValue({
      id: 'resume-id',
      contentId: 'content-id',
    });
    resumeJobServiceMock.createJob.mockReturnValue({ id: 'job-id' });

    await expect(
      controller.uploadResume(file, {
        user: { id: 'user-id' },
      } as Request & { user: { id: string } }),
    ).resolves.toEqual({
      message: 'Resume uploaded successfully',
      jobId: 'job-id',
    });

    expect(resumeServiceMock.saveResume).toHaveBeenCalledWith(
      { guestSessionId: undefined, userId: 'user-id' },
      file,
    );
    expect(asyncLocalStorageMock.exit).toHaveBeenCalledTimes(1);
  });
});
