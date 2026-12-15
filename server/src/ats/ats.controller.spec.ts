import { Test, TestingModule } from '@nestjs/testing';
import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';
import { ResumeService } from '../resume/resume.service';
import { AuthService } from '../auth/auth.service';
import { ParserAccessGuard } from '../auth/guards/parser-access/parser-access.guard';

describe('AtsController', () => {
  let controller: AtsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AtsController],
      providers: [
        AtsService,
        ParserAccessGuard,
        {
          provide: AuthService,
          useValue: {
            validateUserSession: jest.fn(),
            validateGuestSession: jest.fn(),
          },
        },
        {
          provide: ResumeService,
          useValue: { analyzeResume: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<AtsController>(AtsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
