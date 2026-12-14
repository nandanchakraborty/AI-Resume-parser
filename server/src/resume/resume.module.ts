import { Module } from '@nestjs/common';
import { ResumeController } from './resume.controller';
import { ResumeService } from './resume.service';
import { AiModule } from '../ai/ai.module';
import { TextExtractionModule } from '../text-extraction/text-extraction.module';
import { ResumeJobService } from './resume-job.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  controllers: [ResumeController],
  imports: [AiModule, TextExtractionModule,AuthModule],
  providers: [ResumeService,ResumeJobService],
  exports: [ResumeService],
})
export class ResumeModule {}
