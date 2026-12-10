import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Session,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from '../../auth.service';

@Injectable()
export class GuestAuthGuard implements CanActivate {
  constructor(private readonly authservice: AuthService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.cookies?.guest_session;
    if (!token) {
      throw new UnauthorizedException('Guest session not found');
    }
    const isValidate = await this.authservice.validateGuestSession(token);
   if(!isValidate){
    throw new ForbiddenException('invalid session ')
   }
    (request as any).guestSession = Session;
    return true;
  }
}
