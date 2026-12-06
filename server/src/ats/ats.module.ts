import { Module } from '@nestjs/common';
import { AtsService } from './ats.service';
import { AtsController } from './ats.controller';
import { ResumeModule } from '../resume/resume.module';

@Module({
  imports: [ResumeModule],
  controllers: [AtsController],
  providers: [AtsService],
})
export class AtsModule {}
