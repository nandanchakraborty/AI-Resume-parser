import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, createHash, randomBytes, timingSafeEqual } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { PrismaService } from '../prisma/prisma.service';

const USER_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  generateGuestToken() {
    return randomBytes(32).toString('hex');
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

    const session = await this.prisma.guestSession.findUnique({
      where: { tokenHash: this.hashGuestTokne(token) },
    });
    if (!session) {
      throw new UnauthorizedException('Invalid guest session');
    }
    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Guest session expired');
    }
    return session;
  }

  async getGuestSessionStatus(token?: string) {
    if (!token) {
      return null;
    }

    const session = await this.prisma.guestSession.findUnique({
      where: { tokenHash: this.hashGuestTokne(token) },
      select: { parseCount: true, expiresAt: true },
    });
    if (!session || session.expiresAt < new Date()) {
      return null;
    }
    return {
      parseCount: session.parseCount,
      limitReached: session.parseCount >= 1,
    };
  }

  getGoogleAuthorizationUrl(state: string) {
    return this.googleOAuthClient().generateAuthUrl({
      access_type: 'online',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
      state,
    });
  }

  async signInWithGoogle(code: string) {
    const oauthClient = this.googleOAuthClient();
    const { tokens } = await oauthClient.getToken(code);
    if (!tokens.id_token) {
      throw new UnauthorizedException('Google did not return an ID token');
    }

    const ticket = await oauthClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: this.googleClientId(),
    });
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true) {
      throw new UnauthorizedException(
        'A verified Google account is required to sign in',
      );
    }

    const existingAccount = await this.prisma.account.findUnique({
      where: {
        provider_providerAccountId: {
          provider: 'GOOGLE',
          providerAccountId: profile.sub,
        },
      },
    });

    const user = existingAccount
      ? await this.prisma.user.update({
          where: { id: existingAccount.userId },
          data: { name: profile.name, email: profile.email },
        })
      : await this.createGoogleUser(profile.sub, profile.email, profile.name);

    return {
      sessionToken: this.createUserSessionToken(user.id),
      user: { id: user.id, name: user.name, email: user.email },
    };
  }

  async validateUserSession(token?: string) {
    if (!token) {
      return null;
    }

    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra !== undefined) {
      return null;
    }

    const expectedSignature = this.signSessionPayload(payload);
    const receivedSignature = Buffer.from(signature, 'base64url');
    if (
      receivedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return null;
    }

    let session: { userId?: unknown; expiresAt?: unknown };
    try {
      session = JSON.parse(
        Buffer.from(payload, 'base64url').toString('utf8'),
      ) as { userId?: unknown; expiresAt?: unknown };
    } catch {
      return null;
    }
    if (
      typeof session.userId !== 'string' ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return this.prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true },
    });
  }

  private async createGoogleUser(
    providerAccountId: string,
    email: string,
    name?: string,
  ) {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.upsert({
        where: { email },
        update: { name },
        create: { email, name },
      });
      await transaction.account.create({
        data: {
          provider: 'GOOGLE',
          providerAccountId,
          userId: user.id,
        },
      });
      return user;
    });
  }

  private createUserSessionToken(userId: string) {
    const payload = Buffer.from(
      JSON.stringify({
        userId,
        expiresAt: Math.floor(Date.now() / 1000) + USER_SESSION_TTL_SECONDS,
      }),
    ).toString('base64url');
    const signature = this.signSessionPayload(payload).toString('base64url');
    return `${payload}.${signature}`;
  }

  private signSessionPayload(payload: string) {
    const secret = process.env.SESSION_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'SESSION_SECRET must be configured with at least 32 characters',
      );
    }
    return createHmac('sha256', secret).update(payload).digest();
  }

  private googleClientId() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new InternalServerErrorException(
        'GOOGLE_CLIENT_ID is not configured',
      );
    }
    return clientId;
  }

  private googleOAuthClient() {
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientSecret) {
      throw new InternalServerErrorException(
        'GOOGLE_CLIENT_SECRET is not configured',
      );
    }
    return new OAuth2Client(
      this.googleClientId(),
      clientSecret,
      process.env.GOOGLE_CALLBACK_URL ??
        'http://localhost:3000/auth/google/callback',
    );
  }
}
