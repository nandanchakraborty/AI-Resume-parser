import {
  Controller,
  FileTypeValidator,
  Get,
  Logger,
  MaxFileSizeValidator,
  MessageEvent,
  NotFoundException,
  Param,
  ParseFilePipe,
  Post,
  Req,
  Sse,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AsyncLocalStorage } from 'async_hooks';
import type { Request } from 'express';
import type {} from 'multer';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ParserAccessGuard } from '../auth/guards/parser-access/parser-access.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ResumeJobService } from './resume-job.service';
import { ResumeService } from './resume.service';

@Controller('resume')
export class ResumeController {
  private readonly logger = new Logger(ResumeController.name);

  constructor(
    private readonly resumeService: ResumeService,
    private readonly resumeJobService: ResumeJobService,
    private readonly prisma: PrismaService,
    private readonly asyncLocalStorage: AsyncLocalStorage<Map<string, unknown>>,
  ) {}

  private async processResumeJob(
    jobId: string,
    file: Express.Multer.File,
    contentId: string,
    guestSessionId?: string,
  ) {
    try {
      const result = await this.resumeService.analyzeResume(
        file,
        (stage, progress, message) => {
          this.resumeJobService.updateJob(jobId, {
            stage,
            progress,
            message,
          });
        },
      );

      await this.resumeService.completeResume(contentId, result);
      if (guestSessionId) {
        await this.prisma.guestSession.update({
          where: { id: guestSessionId },
          data: {
            parseCount: { increment: 1 },
          },
        });
      }
      this.resumeJobService.updateJob(jobId, {
        stage: 'completed',
        progress: 100,
        message: 'Resume analysis completed!',
        result,
      });
    } catch (error) {
      this.logger.error(
        'Resume analysis failed',
        error instanceof Error ? error.stack : String(error),
      );

      try {
        await this.resumeService.failResume(contentId);
      } catch (persistenceError) {
        this.logger.error(
          'Failed to mark resume content as failed',
          persistenceError instanceof Error
            ? persistenceError.stack
            : String(persistenceError),
        );
      }

      this.resumeJobService.updateJob(jobId, {
        stage: 'failed',
        progress: 0,
        message: 'Resume analysis failed.',
        error: 'Unable to analyze this resume. Please try again.',
      });
    }
  }
  @UseGuards(ParserAccessGuard)
  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadResume(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType:
              /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|text\/plain|image\/png|image\/jpeg)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Req()
    request: Request & {
      guestSession?: { id: string; parseCount: number };
      user?: { id: string };
    },
  ) {
    const savedResume = await this.resumeService.saveResume(
      {
        guestSessionId: request.guestSession?.id,
        userId: request.user?.id,
      },
      file,
    );

    const job = this.resumeJobService.createJob();

    this.asyncLocalStorage.exit(() => {
      void this.processResumeJob(
        job.id,
        file,
        savedResume.contentId,
        request.guestSession?.id,
      );
    });

    return {
      message: 'Resume uploaded successfully',
      jobId: job.id,
    };
  }
  // @Get('test-ai')
  // async testAI() {
  //   return await this.aiService.testGemini();
  // }

  @UseGuards(ParserAccessGuard)
  @Sse('progress/:jobId')
  getProgress(@Param('jobId') jobId: string): Observable<MessageEvent> {
    const job = this.resumeJobService.getJob(jobId);

    if (!job) {
      throw new NotFoundException('Resume job not found');
    }

    return this.resumeJobService.getJobStream(jobId)!.pipe(
      map((update) => ({
        data: update,
      })),
    );
  }

  @UseGuards(ParserAccessGuard)
  @Get('test-job')
  createTestJob() {
    return this.resumeJobService.createJob();
  }
}
