import { createHash } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import { AiService } from '../ai/ai.service';
import { PrismaService } from '../prisma/prisma.service';
import { TextExtractionService } from '../text-extraction/text-extraction.service';
import { ResumeService } from './resume.service';

describe('ResumeService', () => {
  let service: ResumeService;

  const transaction = {
    resumeContent: {
      upsert: jest.fn(),
    },
    resume: {
      create: jest.fn(),
    },
  };
  const prismaMock = {
    $transaction: jest.fn(
      async (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
    resumeContent: {
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ResumeService,
        { provide: TextExtractionService, useValue: {} },
        { provide: AiService, useValue: {} },
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<ResumeService>(ResumeService);
  });

  it('creates a pending content record and links the uploaded resume', async () => {
    const fileBuffer = Buffer.from('resume contents');
    const file = {
      buffer: fileBuffer,
      originalname: 'resume.pdf',
    } as Express.Multer.File;
    const fileChecksum = createHash('sha256').update(fileBuffer).digest('hex');
    transaction.resumeContent.upsert.mockResolvedValue({ id: 'content-id' });
    transaction.resume.create.mockResolvedValue({
      id: 'resume-id',
      contentId: 'content-id',
    });

    await expect(
      service.saveResume({ guestSessionId: 'guest-session-id' }, file),
    ).resolves.toEqual({
      id: 'resume-id',
      contentId: 'content-id',
    });

    expect(transaction.resumeContent.upsert).toHaveBeenCalledWith({
      where: {
        contentChecksum_processingVersion: {
          contentChecksum: fileChecksum,
          processingVersion: 'resume-parser-v1',
        },
      },
      create: {
        contentChecksum: fileChecksum,
        processingVersion: 'resume-parser-v1',
        extractedData: {},
        status: 'PROCESSING',
      },
      update: {},
      select: { id: true },
    });
    expect(transaction.resume.create).toHaveBeenCalledWith({
      data: {
        fileName: 'resume.pdf',
        fileChecksum,
        guestSession: { connect: { id: 'guest-session-id' } },
        content: { connect: { id: 'content-id' } },
      },
      select: { id: true, contentId: true },
    });
  });

  it('associates authenticated uploads with the signed-in user', async () => {
    const file = {
      buffer: Buffer.from('resume contents'),
      originalname: 'resume.pdf',
    } as Express.Multer.File;
    transaction.resumeContent.upsert.mockResolvedValue({ id: 'content-id' });
    transaction.resume.create.mockResolvedValue({
      id: 'resume-id',
      contentId: 'content-id',
    });

    await service.saveResume({ userId: 'user-id' }, file);

    expect(transaction.resume.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user: { connect: { id: 'user-id' } },
          content: { connect: { id: 'content-id' } },
        }),
      }),
    );
  });

  it('rejects uploads without exactly one owner', async () => {
    const file = {
      buffer: Buffer.from('resume contents'),
      originalname: 'resume.pdf',
    } as Express.Multer.File;

    await expect(service.saveResume({}, file)).rejects.toThrow(
      'Resume must have exactly one owner',
    );
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('persists completed and failed processing states', async () => {
    const extractedData = {
      fullName: 'Test Candidate',
      email: '',
      phone: '',
      summary: '',
      skills: [],
      experience: [],
      education: [],
      projects: [],
    };

    await service.completeResume('content-id', extractedData);
    await service.failResume('content-id');

    expect(prismaMock.resumeContent.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'content-id' },
      data: { extractedData, status: 'COMPLETED' },
    });
    expect(prismaMock.resumeContent.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'content-id' },
      data: { status: 'FAILED' },
    });
  });
});
