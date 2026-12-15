import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AiService } from '../ai/ai.service';
import { ResumeData } from '../ai/interfaces/resume-data-interface';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TextExtractionService } from '../text-extraction/text-extraction.service';
import { ResumeStage } from './interfaces/resume-job.interface';

const RESUME_PROCESSING_VERSION = 'resume-parser-v1';

@Injectable()
export class ResumeService {
  constructor(
    private readonly textExtractionService: TextExtractionService,
    private readonly aiService: AiService,
    private readonly prisma: PrismaService,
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
    onProgress?.('extracting_text', 30, 'Extracting text from your resume...');

    const extractedText = await this.extractResumeText(file);

    onProgress?.('analyzing_resume', 65, 'AI is analyzing your resume...');

    return this.aiService.analyzeResume(extractedText);
  }

  async saveResume(
    owner: { guestSessionId?: string; userId?: string },
    file: Express.Multer.File,
  ) {
    if (owner.guestSessionId && owner.userId) {
      throw new BadRequestException('Resume must have exactly one owner');
    }

    const fileChecksum = createHash('sha256').update(file.buffer).digest('hex');
    const ownerRelation = owner.userId
      ? { user: { connect: { id: owner.userId } } }
      : owner.guestSessionId
        ? { guestSession: { connect: { id: owner.guestSessionId } } }
        : null;
    if (!ownerRelation) {
      throw new BadRequestException('Resume must have exactly one owner');
    }

    return this.prisma.$transaction(async (transaction) => {
      const resumeContent = await transaction.resumeContent.upsert({
        where: {
          contentChecksum_processingVersion: {
            contentChecksum: fileChecksum,
            processingVersion: RESUME_PROCESSING_VERSION,
          },
        },
        create: {
          contentChecksum: fileChecksum,
          processingVersion: RESUME_PROCESSING_VERSION,
          extractedData: {},
          status: 'PROCESSING',
        },
        update: {},
        select: { id: true },
      });

      return transaction.resume.create({
        data: {
          fileName: file.originalname,
          fileChecksum,
          ...ownerRelation,
          content: { connect: { id: resumeContent.id } },
        },
        select: { id: true, contentId: true },
      });
    });
  }

  async completeResume(contentId: string, extractedData: ResumeData) {
    const jsonData: Prisma.InputJsonObject = {
      fullName: extractedData.fullName,
      email: extractedData.email,
      phone: extractedData.phone,
      summary: extractedData.summary,
      skills: extractedData.skills,
      experience: extractedData.experience.map((item) => ({
        title: item.title,
        company: item.company,
        location: item.location,
        period: item.period,
        description: item.description,
      })),
      education: extractedData.education.map((item) => ({
        institution: item.institution,
        location: item.location,
        degree: item.degree,
        period: item.period,
      })),
      projects: extractedData.projects.map((item) => ({
        name: item.name,
        description: item.description,
        technologies: item.technologies,
      })),
    };

    return this.prisma.resumeContent.update({
      where: { id: contentId },
      data: {
        extractedData: jsonData,
        status: 'COMPLETED',
      },
    });
  }

  async failResume(contentId: string) {
    return this.prisma.resumeContent.update({
      where: { id: contentId },
      data: { status: 'FAILED' },
    });
  }
}
