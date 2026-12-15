import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../../auth.service';

type GuestRequest = Request & {
  guestSession?: Awaited<ReturnType<AuthService['validateGuestSession']>>;
};

@Injectable()
export class GuestAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<GuestRequest>();
    const token = request.cookies?.guest_session;

    if (!token) {
      throw new UnauthorizedException('Guest session not found');
    }
    const guestSession = await this.authService.validateGuestSession(token);

    if (!guestSession) {
      throw new ForbiddenException('Invalid guest session');
    }
    if (guestSession.parseCount >= 1) {
      throw new ForbiddenException('Guest analysis limit reached');
    }

    request.guestSession = guestSession;
    return true;
  }
}
