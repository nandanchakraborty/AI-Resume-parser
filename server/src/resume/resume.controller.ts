import { Controller, Post } from '@nestjs/common';

@Controller('resume')
export class ResumeController {
  @Post('upload')
  uploadResume() {
    return {
      message: 'Resume upload endpoint is working',
    };
  }
}
