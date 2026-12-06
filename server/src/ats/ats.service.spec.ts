import { Test, TestingModule } from '@nestjs/testing';
import { AtsService } from './ats.service';

describe('AtsService', () => {
  let service: AtsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AtsService],
    }).compile();

    service = module.get<AtsService>(AtsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should calculate matched and missing skills', () => {
    const result = service.analyzeJson({
      resumeText:
        'Software engineer with 5 years of experience in TypeScript, React, Node.js and Docker.',
      job: {
        description:
          'We need a TypeScript React developer with Docker and AWS experience.',
        requiredSkills: ['TypeScript', 'React', 'Docker', 'AWS'],
      },
    });

    expect(result.matchedSkills).toContain('TypeScript');
    expect(result.matchedSkills).toContain('Docker');
    expect(result.missingRequiredSkills).toContain('AWS');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('should require a job description', () => {
    expect(() =>
      service.analyzeJson({
        resumeText: 'TypeScript developer',
        job: { description: '' },
      }),
    ).toThrow('job.description is required');
  });
});
