import { BadRequestException, Injectable } from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { TextExtractionService } from '../text-extraction/text-extraction.service';
import { ResumeStage } from './interfaces/resume-job.interface';
@Injectable()
export class ResumeService {
  constructor(
    private readonly textExtractionService: TextExtractionService,
    private readonly aiService: AiService,
  ) {}
  async extractResumeText(file: Express.Multer.File) {
    const mimetype = file.mimetype;

    if (mimetype === 'application/pdf') {
      return await this.textExtractionService.extractPdfText(file.buffer);
    }

    if (
      mimetype ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return await this.textExtractionService.extractDocsText(file.buffer);
    }

    if (mimetype === 'text/plain') {
      return await this.textExtractionService.extractTxtText(file.buffer);
    }

    if (mimetype.startsWith('image/')) {
      return await this.textExtractionService.extractImageText(file.buffer);
    }

    throw new Error('Unsupported file type');
  }
  async analyzeResume(
  file: Express.Multer.File,
  onProgress?: (
    stage: ResumeStage,
    progress: number,
    message: string,
  ) => void,
) {
  onProgress?.(
    'extracting_text',
    30,
    'Extracting text from your resume...',
  );

  const extractedText = await this.extractResumeText(file);

  onProgress?.(
    'analyzing_resume',
    65,
    'AI is analyzing your resume...',
  );

  const result = await this.aiService.analyzeResume(extractedText);

  return result;
}
}
