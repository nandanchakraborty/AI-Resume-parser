import { Controller, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { GuestAuthGuard } from './guards/guest-auth/guest-auth.guard';

@Controller('auth')

export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @UseGuards(GuestAuthGuard)
  @Post('/guest')
  async createGuest(@Res({ passthrough: true }) res: Response) {
    const token = await this.authService.createGuestSession();
    res.cookie('guest_session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { message: 'guest session created successfully' };
  }
  @Get('/guest/me')
 async guest(@Req() request: Request) {
    const token = request.cookies.guest_session;
    const session = await this.authService.validateGuestSession(token);
  return {
    message: 'Guest session valid',
    guestId : session.id,
    parseCount :session.parseCount,
  }

}
}
