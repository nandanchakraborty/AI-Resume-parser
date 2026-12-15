import {
  Body,
  Controller,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ParserAccessGuard } from '../auth/guards/parser-access/parser-access.guard';
import { AtsService } from './ats.service';
import type {
  AtsJsonRequest,
  JobRequirement,
} from './interface/job-requirement.interface';
import { ResumeService } from '../resume/resume.service';

@Controller('ats')
export class AtsController {
  constructor(
    private readonly atsService: AtsService,
    private readonly resumeService: ResumeService,
  ) {}

  @UseGuards(ParserAccessGuard)
  @Post('analyze')
  analyze(@Body() request: AtsJsonRequest) {
    return this.atsService.analyzeJson(request);
  }

  @UseGuards(ParserAccessGuard)
  @Post('analyze-upload')
  @UseInterceptors(FileInterceptor('file'))
  async analyzeUpload(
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
    @Body('jobDescription') jobDescription: string,
    @Body('jobTitle') jobTitle?: string,
  ) {
    const resumeData = await this.resumeService.analyzeResume(file);
    const job: JobRequirement = {
      title: jobTitle,
      description: jobDescription,
    };
    return this.atsService.analyze(
      this.resumeDataToText(resumeData),
      resumeData,
      job,
    );
  }

  private resumeDataToText(resumeData: AtsJsonRequest['resumeData']): string {
    if (!resumeData) return '';
    return [
      resumeData.summary,
      resumeData.skills.join(' '),
      resumeData.experience
        .map((item) => `${item.title} ${item.description.join(' ')}`)
        .join(' '),
      resumeData.education
        .map((item) => `${item.degree} ${item.institution}`)
        .join(' '),
      resumeData.projects
        .map(
          (item) =>
            `${item.name} ${item.description} ${item.technologies.join(' ')}`,
        )
        .join(' '),
    ].join(' ');
  }
}
