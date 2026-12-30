import { FriendsGateway } from './friends.gateway';

type Deps = ConstructorParameters<typeof FriendsGateway>;
type SendArgs = Parameters<FriendsGateway['handleSend']>;

describe('FriendsGateway', () => {
  const setUp = () => {
    const service = {
      areFriends: jest.fn().mockResolvedValue(true),
      createMessage: jest.fn((senderId: string, _: string, text: string) =>
        Promise.resolve({ id: 'm1', senderId, text }),
      ),
      markRead: jest.fn().mockResolvedValue(['m1']),
    };
    const gateway = new FriendsGateway(service as unknown as Deps[0]);
    const emit = jest.fn();
    const to = jest.fn((_rooms: string | string[]) => ({ emit }));
    gateway.server = { to } as unknown as FriendsGateway['server'];
    const client = {
      user: { sub: 'u1' },
      to: () => ({ emit: jest.fn() }),
    } as unknown as SendArgs[0];
    const send = () =>
      gateway.handleSend(client, { friendId: 'u2', text: 'hi' });
    return { service, gateway, client, send, to, emit };
  };

  it('delivers a message to both friends and to nobody else', async () => {
    const { send, to, emit } = setUp();
    await expect(send()).resolves.toEqual({ ok: true });
    expect(to).toHaveBeenCalledWith(['user:u1', 'user:u2']);
    expect(emit).toHaveBeenCalledWith('dm:message', {
      id: 'm1',
      senderId: 'u1',
      recipientId: 'u2',
      text: 'hi',
    });
  });

  it('takes nothing from those who are not friends', async () => {
    const { service, send, emit } = setUp();
    service.areFriends.mockResolvedValue(false);
    await expect(send()).resolves.toEqual({ ok: false });
    expect(service.createMessage).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('tells the writer which messages are read, once', async () => {
    const { service, gateway, client, to, emit } = setUp();
    await gateway.handleRead(client, { friendId: 'u2' });
    expect(to.mock.calls).toEqual([['user:u2']]);
    expect(emit).toHaveBeenCalledWith('dm:seen', {
      friendId: 'u1',
      ids: ['m1'],
    });

    service.markRead.mockResolvedValue([]);
    await gateway.handleRead(client, { friendId: 'u2' });
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('tells every player about a change, but not many times', () => {
    const { gateway, client, to } = setUp();
    for (const friendId of ['u2', 'u3', 'u2']) {
      gateway.handleNotify(client, { friendId });
    }
    expect(to.mock.calls).toEqual([['user:u2'], ['user:u3']]);
  });

  it('does not take messages one right after another', async () => {
    const { service, send } = setUp();
    await send();
    await expect(send()).resolves.toEqual({ ok: false });
    expect(service.createMessage).toHaveBeenCalledTimes(1);
  });
});
