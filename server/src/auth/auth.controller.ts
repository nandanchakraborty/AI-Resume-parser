import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'crypto';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax' as const,
      path: '/',
    };
  }

  @Post('/guest')
  async createGuest(
    @Req() request: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (request.cookies?.guest_session) {
      return { message: 'Guest session cookie already exists' };
    }

    const token = await this.authService.createGuestSession();
    res.cookie('guest_session', token, {
      ...this.cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { message: 'guest session created successfully' };
  }

  @Get('/status')
  async status(@Req() request: Request) {
    const user = await this.authService.validateUserSession(
      request.cookies?.user_session,
    );
    if (user) {
      return {
        authenticated: true,
        canUseParser: true,
        user,
        guestLimitReached: false,
      };
    }

    const guest = await this.authService.getGuestSessionStatus(
      request.cookies?.guest_session,
    );
    return {
      authenticated: false,
      canUseParser: !guest?.limitReached,
      guestLimitReached: guest?.limitReached ?? false,
      parseCount: guest?.parseCount ?? 0,
    };
  }

  @Get('/guest/me')
  async guest(@Req() request: Request) {
    const token = request.cookies?.guest_session;
    const session = await this.authService.validateGuestSession(token);
    return {
      message: 'Guest session valid',
      guestId: session.id,
      parseCount: session.parseCount,
    };
  }

  @Get('/google')
  google(@Res() response: Response) {
    const state = randomBytes(32).toString('hex');
    response.cookie('google_oauth_state', state, {
      ...this.cookieOptions(),
      maxAge: 10 * 60 * 1000,
    });
    return response.redirect(this.authService.getGoogleAuthorizationUrl(state));
  }

  @Get('/google/callback')
  async googleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const expectedState = request.cookies?.google_oauth_state;
    const stateBytes = Buffer.from(state ?? '');
    const expectedStateBytes = Buffer.from(expectedState ?? '');
    if (
      !code ||
      !state ||
      !expectedState ||
      stateBytes.length !== expectedStateBytes.length ||
      !timingSafeEqual(stateBytes, expectedStateBytes)
    ) {
      throw new BadRequestException('Invalid Google OAuth state');
    }

    response.clearCookie('google_oauth_state', this.cookieOptions());
    const { sessionToken } = await this.authService.signInWithGoogle(code);
    response.cookie('user_session', sessionToken, {
      ...this.cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    response.clearCookie('guest_session', this.cookieOptions());
    const frontendUrl = new URL(
      process.env.FRONTEND_URL ?? 'http://localhost:5173',
    );
    frontendUrl.searchParams.set('auth', 'success');
    return response.redirect(frontendUrl.toString());
  }

  @Post('/logout')
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('user_session', this.cookieOptions());
    return { message: 'Signed out successfully' };
  }
}
