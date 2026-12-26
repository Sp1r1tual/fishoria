import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { AuthEntity } from './entities/auth.entity';
import { AuthService } from './auth.service';
import { GoogleAuthGuard } from './guards/google-auth.guard';

type AuthServiceDeps = ConstructorParameters<typeof AuthService>;

describe('AuthService', () => {
  const setup = (entity: Record<string, jest.Mock>) => {
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
    };
    const mail = {
      sendActivationMail: jest.fn().mockResolvedValue(undefined),
      sendPasswordChangedMail: jest.fn().mockResolvedValue(undefined),
    };
    const authEntity = {
      cleanUpRefreshTokens: jest.fn().mockResolvedValue(undefined),
      createRefreshToken: jest.fn().mockResolvedValue({ token: 'new-refresh' }),
      findActiveBan: jest.fn().mockResolvedValue(null),
      ...entity,
    };
    const service = new AuthService(
      { sign: () => 'access' } as unknown as AuthServiceDeps[0],
      { get: () => '7d' } as unknown as AuthServiceDeps[1],
      redis as unknown as AuthServiceDeps[2],
      mail as unknown as AuthServiceDeps[3],
      authEntity as unknown as AuthServiceDeps[4],
    );
    return { service, redis, mail, authEntity };
  };

  const savedToken = {
    id: 'token-id',
    userId: 'user-id',
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    user: { id: 'user-id', email: 'a@b.c', role: 'PLAYER', language: 'en' },
  };

  describe('refreshTokens', () => {
    it('gives new tokens to the request that used up the old one', async () => {
      const { service } = setup({
        findRefreshToken: jest.fn().mockResolvedValue(savedToken),
        deleteRefreshTokenById: jest.fn().mockResolvedValue({ count: 1 }),
      });
      await expect(service.refreshTokens('old')).resolves.toMatchObject({
        refresh_token: 'new-refresh',
      });
    });

    it('gives nothing to a parallel request with the same token', async () => {
      const { service, authEntity } = setup({
        findRefreshToken: jest.fn().mockResolvedValue(savedToken),
        deleteRefreshTokenById: jest.fn().mockResolvedValue({ count: 0 }),
      });
      await expect(service.refreshTokens('old')).resolves.toBeNull();
      expect(authEntity.createRefreshToken).not.toHaveBeenCalled();
    });
  });

  it('remembers a temporary ban no longer than it lasts', async () => {
    const { service, redis } = setup({
      findUserByEmail: jest.fn().mockResolvedValue({
        id: 'user-id',
        isActivated: true,
        password: await bcrypt.hash('password', 4),
      }),
      findActiveBan: jest.fn().mockResolvedValue({
        reason: 'spam',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    });

    await expect(service.validateUser('a@b.c', 'password')).rejects.toThrow(
      UnauthorizedException,
    );
    const { ex } = redis.set.mock.calls[0][2] as { ex: number };
    expect(ex).toBeGreaterThan(0);
    expect(ex).toBeLessThanOrEqual(60);
  });

  it('stores the email of a new account in lower case', async () => {
    const createUser = jest
      .fn()
      .mockResolvedValue({ id: 'id', email: 'new@b.c', language: 'en' });
    const { service } = setup({
      findUserByEmail: jest.fn().mockResolvedValue(null),
      createUser,
    });

    await service.register({
      email: 'New@B.c',
      password: 'password',
      username: 'Fisher',
      language: 'en',
    });
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@b.c' }),
    );
  });

  it('gives a new Google account the language of the site', async () => {
    const createUser = jest.fn().mockResolvedValue({ id: 'id' });
    const { service } = setup({
      findUserByGoogleOrEmail: jest.fn().mockResolvedValue(null),
      createUser,
    });

    await service.validateOAuthUser(
      { googleId: 'google-id', email: 'new@b.c', displayName: 'Fisher' },
      'uk',
    );
    expect(createUser).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'uk' }),
    );
  });

  it.each([
    [
      'https://lh3.googleusercontent.com/a/old',
      'https://lh3.googleusercontent.com/a/new',
    ],
    [null, 'https://lh3.googleusercontent.com/a/new'],
    ['profile_01.webp', 'profile_01.webp'],
    ['https://storage/user-id.webp', 'https://storage/user-id.webp'],
  ])('on a Google login turns avatar %s into %s', async (avatar, expected) => {
    const updateUser = jest.fn().mockResolvedValue({ id: 'user-id' });
    const { service } = setup({
      findUserByGoogleOrEmail: jest
        .fn()
        .mockResolvedValue({ id: 'user-id', isActivated: true, avatar }),
      updateUser,
    });
    await service.validateOAuthUser({
      googleId: 'google-id',
      email: 'a@b.c',
      displayName: 'Fisher',
      picture: 'https://lh3.googleusercontent.com/a/new',
    });
    expect(updateUser).toHaveBeenCalledWith(
      'user-id',
      expect.objectContaining({ avatar: expected }),
    );
  });
});

describe('AuthService: a new password', () => {
  const user = { id: 'user-id', email: 'a@b.c', password: 'hash' };
  const setup = () => {
    const executePasswordResetTx = jest.fn().mockResolvedValue(undefined);
    const sendPasswordChangedMail = jest.fn().mockResolvedValue(undefined);
    const service = new AuthService(
      {} as AuthServiceDeps[0],
      {} as AuthServiceDeps[1],
      {} as AuthServiceDeps[2],
      { sendPasswordChangedMail } as unknown as AuthServiceDeps[3],
      {
        findPasswordResetToken: jest.fn().mockResolvedValue({
          userId: user.id,
          user,
          expiresAt: new Date(Date.now() + 60_000),
        }),
        executePasswordResetTx,
      } as unknown as AuthServiceDeps[4],
    );
    return { service, executePasswordResetTx, sendPasswordChangedMail };
  };

  it('tells the owner of the account about the change', async () => {
    const { service, executePasswordResetTx, sendPasswordChangedMail } =
      setup();
    await service.resetPassword('token', 'new-password');
    expect(executePasswordResetTx).toHaveBeenCalledWith(
      'user-id',
      expect.any(String),
    );
    expect(sendPasswordChangedMail).toHaveBeenCalledWith(user);
  });

  it('checks a link without giving away the user record', async () => {
    await expect(
      setup().service.verifyPasswordResetToken('token'),
    ).resolves.toEqual({ sub: 'user-id', email: 'a@b.c' });
  });
});

describe('GoogleAuthGuard', () => {
  const askGoogle = (query: Record<string, unknown>) =>
    new GoogleAuthGuard().getAuthenticateOptions({
      switchToHttp: () => ({ getRequest: () => ({ query }) }),
    } as unknown as ExecutionContext);

  it('takes the language of the site to Google and back', () => {
    expect(askGoogle({ lang: 'uk' })).toEqual({ state: 'uk' });
  });

  it('takes nothing else from the address', () => {
    expect(askGoogle({ lang: '<script>' })).toEqual({ state: 'en' });
    expect(askGoogle({})).toEqual({ state: 'en' });
  });
});

describe('AuthEntity.findUserByEmail', () => {
  const createEntity = (stored: string) =>
    new AuthEntity({
      user: {
        findUnique: ({ where }: { where: { email: string } }) =>
          Promise.resolve(where.email === stored ? { email: stored } : null),
      },
    } as unknown as ConstructorParameters<typeof AuthEntity>[0]);

  it('finds a lower-case account however the address is typed', async () => {
    const entity = createEntity('fisher@b.c');
    await expect(entity.findUserByEmail('Fisher@B.c')).resolves.toBeTruthy();
  });

  it('still finds an older account stored with capitals', async () => {
    const entity = createEntity('Fisher@b.c');
    await expect(entity.findUserByEmail('Fisher@b.c')).resolves.toBeTruthy();
  });
});
