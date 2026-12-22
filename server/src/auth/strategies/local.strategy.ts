import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { AuthService } from '../auth.service';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({ usernameField: 'email' });
  }

  async validate(
    email: string,
    password: string,
  ): Promise<Record<string, unknown>> {
    // The guard runs before the DTO is validated: the body may hold anything.
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new UnauthorizedException('landing.auth.errors.generic');
    }

    const user = await this.authService.validateUser(email, password);

    return user as Record<string, unknown>;
  }
}
