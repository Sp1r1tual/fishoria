import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import ms from 'ms';
import * as bcrypt from 'bcrypt';

import { RedisService } from '../common/redis/redis.service';
import { MailService, type IRecipient } from '../mail/mail.service';
import { AuthEntity } from './entities/auth.entity';
import { GoogleAuthPayloadDto } from './dto/google-payload.dto';
import { RegisterDto } from './dto/register.dto';
import { DEFAULT_AVATAR } from '../common/configs/starter-kit';
import { getBanKeyTtl } from '../common/utils/ban.util';
import { normalizeEmail } from '../common/utils/email.util';

const GOOGLE_AVATAR_URL = /^https:\/\/[^/]+\.googleusercontent\.com\//;

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redis: RedisService,
    private readonly mailService: MailService,
    private readonly authEntity: AuthEntity,
  ) {}

  async validateOAuthUser(user: GoogleAuthPayloadDto, language?: string) {
    // Without an email we cannot safely match an existing account:
    // `{ email: undefined }` in a Prisma OR would match any user.
    if (!user?.googleId || !user.email) {
      throw new UnauthorizedException('landing.auth.errors.generic');
    }

    let internalUser = await this.authEntity.findUserByGoogleOrEmail(
      user.googleId,
      user.email,
    );

    if (internalUser) {
      let avatar = internalUser.avatar;
      // Google links go dead when the photo changes: take the fresh one.
      if (user.picture && (!avatar || GOOGLE_AVATAR_URL.test(avatar))) {
        avatar = user.picture;
      }

      // Google has just proven ownership of this email. If the account was
      // never activated, its password was set by whoever registered it, not
      // necessarily by the owner: drop it so it cannot be used to sign in.
      const wasActivated = internalUser.isActivated;

      internalUser = await this.authEntity.updateUser(internalUser.id, {
        googleId: user.googleId,
        username: internalUser.username || user.displayName,
        avatar,
        isActivated: true,
        ...(!wasActivated && { password: null, activationLink: null }),
      });

      if (!wasActivated) {
        await this.authEntity.deleteRefreshTokensByUser(internalUser.id);
      }
    } else {
      internalUser = await this.authEntity.createUser({
        googleId: user.googleId,
        email: normalizeEmail(user.email),
        username: user.displayName,
        avatar: user.picture,
        isActivated: true,
        language,
      });
    }

    await this.assertNotBanned(internalUser.id);

    return internalUser;
  }

  private async assertNotBanned(userId: string) {
    const ban = await this.authEntity.findActiveBan(userId);
    if (!ban) return;

    await this.redis.set(`ban:${userId}`, ban.reason, {
      ex: getBanKeyTtl(ban.expiresAt),
    });
    throw new UnauthorizedException(
      `landing.auth.errors.accountBanned:::${ban.reason}`,
    );
  }

  async validateUser(
    email: string,
    pass: string,
  ): Promise<Record<string, unknown> | null> {
    const user = await this.authEntity.findUserByEmail(email);
    if (!user) {
      throw new UnauthorizedException('landing.auth.errors.userNotFound');
    }

    if (!user.password) {
      throw new UnauthorizedException('landing.auth.errors.googleAccount');
    }

    const isMatch = await bcrypt.compare(pass, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('landing.auth.errors.incorrectPassword');
    }

    if (!user.isActivated) {
      throw new UnauthorizedException('landing.auth.errors.emailNotActivated');
    }

    await this.assertNotBanned(user.id);

    const { password: _password, ...result } = user;
    return result;
  }

  async register(dto: RegisterDto) {
    const candidate = await this.authEntity.findUserByEmail(dto.email);

    if (candidate) {
      throw new BadRequestException('landing.auth.errors.userAlreadyExists');
    }

    const hashPassword = await bcrypt.hash(dto.password, 10);
    const activationLink = randomBytes(32).toString('hex');

    const user = await this.authEntity.createUser({
      email: normalizeEmail(dto.email),
      password: hashPassword,
      username: dto.username,
      avatar: DEFAULT_AVATAR,
      activationLink,
      language: dto.language,
    });

    try {
      await this.sendActivationMail(user, activationLink);
    } catch (error) {
      // Do not leave behind an account nobody can activate: it would block
      // this email from registering again.
      await this.authEntity.deleteUser(user.id).catch(() => null);
      throw error;
    }

    // Never return the user record: it holds the password hash and the
    // activation link.
    return { success: true, message: 'landing.auth.registerSuccess' };
  }

  async resendActivation(email: string, language?: string) {
    const user = await this.authEntity.findUserByEmail(email);

    // Same answer whether or not the account exists.
    if (!user || user.isActivated || !user.password) return;

    const activationLink = randomBytes(32).toString('hex');
    await this.authEntity.updateUser(user.id, { activationLink });

    await this.sendActivationMail(
      { ...user, language: language || user.language },
      activationLink,
    );
  }

  private async sendActivationMail(player: IRecipient, activationLink: string) {
    await this.mailService.sendActivationMail(
      player,
      `${this.configService.get('API_URL')}/auth/activate/${activationLink}`,
    );
  }

  async activate(activationLink: string) {
    const user = await this.authEntity.findUserByActivationLink(activationLink);

    if (!user) {
      throw new BadRequestException(
        'landing.auth.errors.invalidActivationLink',
      );
    }

    await this.authEntity.updateUser(user.id, {
      isActivated: true,
      activationLink: null,
    });
  }

  async login(
    user: {
      id: string;
      email: string;
      role: string;
      language: string;
      username?: string | null;
      avatar?: string | null;
    },
    userAgent?: string,
    ip?: string,
  ) {
    const payload = {
      email: user.email,
      sub: user.id,
      role: user.role,
      language: user.language,
    };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = await this.generateRefreshToken(
      user.id,
      userAgent,
      ip,
    );

    const { id, email, role, language, username, avatar } = user;

    return {
      access_token: accessToken,
      refresh_token: refreshToken.token,
      role,
      user: { id, email, role, language, username, avatar },
    };
  }

  async generateRefreshToken(userId: string, userAgent?: string, ip?: string) {
    await this.authEntity.cleanUpRefreshTokens(userId, 5);

    const token = randomBytes(40).toString('hex');
    const expiresIn = this.configService.get<string>(
      'JWT_REFRESH_TOKEN_EXPIRATION',
    )!;
    const expiresAt = new Date(Date.now() + ms(expiresIn as ms.StringValue));

    return await this.authEntity.createRefreshToken({
      token,
      user: { connect: { id: userId } },
      userAgent,
      ip,
      expiresAt,
    });
  }

  async logout(refreshToken: string) {
    await this.authEntity.deleteRefreshToken(refreshToken).catch(() => null);
  }

  async refreshTokens(refreshToken: string, userAgent?: string, ip?: string) {
    const savedToken = await this.authEntity.findRefreshToken(refreshToken);

    if (
      !savedToken ||
      savedToken.expiresAt < new Date() ||
      savedToken.revokedAt
    ) {
      if (savedToken) {
        await this.authEntity.deleteRefreshTokenById(savedToken.id);
      }
      return null;
    }

    const banReason = await this.redis.get(`ban:${savedToken.userId}`);
    if (banReason) {
      await this.authEntity.deleteRefreshTokenById(savedToken.id);
      throw new ForbiddenException(`ACCOUNT_BANNED:::${banReason}`);
    }

    // A refresh token works once: whoever deletes the row wins, a parallel
    // request with the same token gets nothing.
    const { count } = await this.authEntity.deleteRefreshTokenById(
      savedToken.id,
    );
    if (count === 0) return null;

    return await this.login(savedToken.user, userAgent, ip);
  }

  async requestPasswordReset(
    email: string,
    userAgent?: string,
    ip?: string,
    language?: string,
  ) {
    const user = await this.authEntity.findUserByEmail(email);
    if (!user) return;

    await this.authEntity.deletePasswordResetTokensByUser(user.id);

    const token = randomBytes(32).toString('hex');
    const expiresIn = this.configService.get<string>(
      'JWT_RESET_TOKEN_EXPIRATION',
    )!;
    const validForMs = ms(expiresIn as ms.StringValue);
    const expiresAt = new Date(Date.now() + validForMs);

    await this.authEntity.createPasswordResetToken({
      token,
      user: { connect: { id: user.id } },
      expiresAt,
      userAgent,
      ip,
    });

    const resetLink = `${this.configService.get<string>('CLIENT_URL')}/reset-password?token=${token}`;
    await this.mailService.sendPasswordResetMail(
      { ...user, language: language || user.language },
      resetLink,
      validForMs,
    );
  }

  /** Goes to the browser as it is: never add the user record here. */
  async verifyPasswordResetToken(token: string) {
    const { userId, user } = await this.findValidResetToken(token);
    return { sub: userId, email: user.email };
  }

  private async findValidResetToken(token: string) {
    const resetToken = await this.authEntity.findPasswordResetToken(token);

    if (!resetToken || resetToken.expiresAt < new Date()) {
      throw new UnauthorizedException('landing.auth.errors.invalidResetToken');
    }

    return resetToken;
  }

  async resetPassword(token: string, newPass: string) {
    const { userId, user } = await this.findValidResetToken(token);
    const hashPassword = await bcrypt.hash(newPass, 10);

    await this.authEntity.executePasswordResetTx(userId, hashPassword);
    await this.mailService.sendPasswordChangedMail(user);
  }
}
