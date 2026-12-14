import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  generateGuestToken() {
    const token = randomBytes(32).toString('hex');

    return token;
  }
  hashGuestTokne(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
  async createGuestSession(): Promise<string> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    const token = this.generateGuestToken();
    const tokenHash = this.hashGuestTokne(token);
    await this.prisma.guestSession.create({
      data: {
        tokenHash,
        expiresAt,
      },
    });
    return token;
  }

  async validateGuestSession(token: string) {
    if (!token) {
      throw new UnauthorizedException('Guest session not found');
    }
    const tokenHash = this.hashGuestTokne(token);
    const session = await this.prisma.guestSession.findUnique({
      where: {
        tokenHash,
      },
    });
    if (!session) {
      throw new UnauthorizedException('invalid guest session');
    }
    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('guess session expired');
    }
    if (session.parseCount >= 1) {
      throw new ForbiddenException('Guest analysis limit reached');
    }
    return session;
  }
}
