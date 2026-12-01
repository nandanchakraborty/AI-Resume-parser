import {
  Controller,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  Get,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import type {} from 'multer';
import { AiService } from '../ai/ai.service';
import { ResumeService } from './resume.service';
type ResumeFile = NonNullable<Request['file']>;

@Controller('resume')
export class ResumeController {
  constructor(private readonly aiService: AiService, private readonly resumeService:ResumeService){}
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
    const extractedText = await this.resumeService.extractResumeText(file);
    return {
      message:'Resume  text extracted ',
      text: extractedText,
      
    };
  }
  @Get('test-ai')
    async testAI(){
      return  await this.aiService.testGemini();
      
    }
  
}
