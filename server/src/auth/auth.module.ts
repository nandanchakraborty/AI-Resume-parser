import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GuestAuthGuard } from './guards/guest-auth/guest-auth.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService,GuestAuthGuard],
  exports:[AuthService,GuestAuthGuard],
})
export class AuthModule {}
