import type { ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';

import { AdminController } from '../admin/admin.controller';
import { AuthController } from '../auth/auth.controller';
import { GameController } from '../game/game.controller';
import { ClosureGuard } from './closure.guard';
import type { ClosureService } from './closure.service';

const SECRET = 'secret-of-the-test-secret-of-the-test';
const jwt = new JwtService({});
const sign = (role: string, secret = SECRET) => jwt.sign({ role }, { secret });

const call = (
  controller: object,
  { isClosed = true, cookie = '', bearer = '' },
) =>
  new ClosureGuard(
    new Reflector(),
    { isClosed: () => Promise.resolve(isClosed) } as unknown as ClosureService,
    jwt,
    { get: () => SECRET } as unknown as ConfigService,
  ).canActivate({
    getHandler: () => () => undefined,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => ({
        cookies: cookie ? { Authentication: cookie } : {},
        headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
      }),
    }),
  } as unknown as ExecutionContext);

describe('ClosureGuard', () => {
  it('refuses players while the game is closed', async () => {
    const token = sign('PLAYER');
    await expect(call(GameController, { cookie: token })).rejects.toThrow(
      'GAME_CLOSED',
    );
    await expect(call(GameController, { bearer: token })).rejects.toThrow(
      'GAME_CLOSED',
    );
  });

  it.each([
    ['a moderator', GameController, { cookie: sign('MODERATOR') }],
    [
      'everyone while the game is open',
      GameController,
      { cookie: sign('PLAYER'), isClosed: false },
    ],
    ['the sign-in', AuthController, { cookie: sign('PLAYER') }],
    ['the panel', AdminController, { cookie: sign('PLAYER') }],
    // The route answers 401, and the client refreshes the token.
    ['a request without a session', GameController, {}],
    [
      'a token that is not valid',
      GameController,
      { cookie: sign('PLAYER', 'other-secret-other-secret-other-1') },
    ],
  ])('does not stop %s', async (_name, controller, request) => {
    await expect(call(controller, request)).resolves.toBe(true);
  });
});
