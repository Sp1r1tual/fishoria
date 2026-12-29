import { Logger } from '@nestjs/common';

import { ChatGateway } from './chat.gateway';

type Deps = ConstructorParameters<typeof ChatGateway>;
type JoinArgs = Parameters<ChatGateway['handleJoin']>;

const user = { id: 'u1', username: 'Fisher', role: 'PLAYER' };

describe('ChatGateway', () => {
  const setUp = () => {
    let answer = () => {};
    const chatService = {
      getUser: jest.fn(
        () => new Promise((resolve) => (answer = () => resolve(user))),
      ),
      addOnlineUser: jest.fn().mockResolvedValue(undefined),
      removeOnlineUser: jest.fn().mockResolvedValue(undefined),
      getLakeRoomState: jest.fn().mockResolvedValue({}),
      getHistory: jest.fn().mockResolvedValue({ messages: [], events: [] }),
      getLastReadPointers: jest.fn().mockResolvedValue({}),
      getAllLakesOnlineCount: jest.fn().mockResolvedValue({}),
      createChatMessage: jest.fn(),
    };
    const friendsService = { getFriendIds: jest.fn().mockResolvedValue([]) };
    const gateway = new ChatGateway(
      chatService as unknown as Deps[0],
      {} as Deps[1],
      friendsService as unknown as Deps[2],
    );
    const emit = jest.fn();
    gateway.server = {
      emit,
      to: () => ({ emit }),
    } as unknown as ChatGateway['server'];
    const client = {
      id: 's1',
      user: { sub: 'u1' },
      join: jest.fn(),
      leave: jest.fn(),
      emit: jest.fn(),
    } as unknown as JoinArgs[0];

    return {
      gateway,
      chatService,
      friendsService,
      client,
      answer: () => answer(),
    };
  };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(['handleLeave', 'handleDisconnect'] as const)(
    'does not keep online who is gone before the join is over: %s',
    async (goAway) => {
      const { gateway, chatService, client, answer } = setUp();
      const joining = gateway.handleJoin(client, { lakeId: 'forest_lake' });
      await gateway[goAway](client);
      answer();
      await joining;
      expect(chatService.addOnlineUser).not.toHaveBeenCalled();
    },
  );

  it('tells only about friends, and at which lake they are', async () => {
    const { gateway, friendsService, client, answer } = setUp();
    const joining = gateway.handleJoin(client, { lakeId: 'forest_lake' });
    answer();
    await joining;

    const socket = (id: string, sub: string) =>
      [id, { id, data: { user: { sub } } }] as const;
    const sockets = new Map([
      socket('s1', 'u1'),
      socket('s2', 'u1'),
      socket('s3', 'u3'),
      socket('s4', 'stranger'),
    ]);
    Object.assign(gateway.server, { sockets });
    const ask = { user: { sub: 'u2' } } as unknown as JoinArgs[0];

    await expect(gateway.handleFriendsOnline(ask)).resolves.toEqual({});
    friendsService.getFriendIds.mockResolvedValue(['u1', 'u3', 'u4']);
    await expect(gateway.handleFriendsOnline(ask)).resolves.toEqual({
      u1: 'forest_lake',
      u3: null,
    });
  });

  it('tells whether the message is taken', async () => {
    const { gateway, chatService, client, answer } = setUp();
    const send = () => gateway.handleMessage(client, { text: 'hi' });
    await expect(send()).resolves.toEqual({ ok: false });

    const joining = gateway.handleJoin(client, { lakeId: 'forest_lake' });
    answer();
    await joining;
    chatService.createChatMessage.mockResolvedValueOnce({ id: 'msg_1_u1' });
    await expect(send()).resolves.toEqual({ ok: true });
    chatService.createChatMessage.mockResolvedValueOnce(null);
    await expect(send()).resolves.toEqual({ ok: false });
  });
});
