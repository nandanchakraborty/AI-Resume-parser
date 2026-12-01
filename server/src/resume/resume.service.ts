import { Injectable } from '@nestjs/common';
import { TextExtractionService } from '../text-extraction/text-extraction.service';

@Injectable()
export class ResumeService {
  constructor(private readonly textExtractionService: TextExtractionService) {}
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
}
