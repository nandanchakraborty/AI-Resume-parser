import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GuestAuthGuard } from './guards/guest-auth/guest-auth.guard';
import { ParserAccessGuard } from './guards/parser-access/parser-access.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, GuestAuthGuard, ParserAccessGuard],
  exports: [AuthService, GuestAuthGuard, ParserAccessGuard],
})
export class AuthModule {}
