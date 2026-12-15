import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../../auth.service';

type ParserRequest = Request & {
  guestSession?: Awaited<ReturnType<AuthService['validateGuestSession']>>;
  user?: { id: string; name: string | null; email: string | null };
};

@Injectable()
export class ParserAccessGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ParserRequest>();
    const user = await this.authService.validateUserSession(
      request.cookies?.user_session,
    );
    if (user) {
      request.user = user;
      return true;
    }

    const guestToken = request.cookies?.guest_session;
    if (!guestToken) {
      throw new UnauthorizedException(
        'Start a guest session or sign in with Google',
      );
    }

    const guestSession =
      await this.authService.validateGuestSession(guestToken);
    if (guestSession.parseCount >= 1) {
      throw new ForbiddenException(
        'Guest limit reached. Sign in with Google to continue.',
      );
    }

    request.guestSession = guestSession;
    return true;
  }
}
