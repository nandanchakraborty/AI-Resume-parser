import { AsyncLocalStorage } from 'async_hooks';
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
  Sse,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import type {} from 'multer';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AiService } from '../ai/ai.service';
import { ResumeJobService } from './resume-job.service';
import { ResumeService } from './resume.service';
type ResumeFile = NonNullable<Request['file']>;

@Controller('resume')
export class ResumeController {
  private readonly logger = new Logger(ResumeController.name);

  constructor(
    private readonly aiService: AiService,
    private readonly resumeService: ResumeService,
    private readonly resumeJobService: ResumeJobService,
    private readonly asyncLocalStorage: AsyncLocalStorage<Map<string, unknown>>,
  ) {}
  private async processResumeJob(jobId: string, file: Express.Multer.File) {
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
      this.resumeJobService.updateJob(jobId, {
        stage: 'failed',
        progress: 0,
        message: 'Resume analysis failed.',
        error: 'Unable to analyze this resume. Please try again.',
      });
    }
  }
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
  ) {
    const job = this.resumeJobService.createJob();

    this.asyncLocalStorage.exit(() => {
      void this.processResumeJob(job.id, file);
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

  @Get('test-job')
createTestJob() {
  return this.resumeJobService.createJob();
}
}
