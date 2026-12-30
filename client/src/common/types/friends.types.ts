import type { IUser } from './auth.types';

export interface IFriend extends Pick<
  IUser,
  'id' | 'username' | 'avatar' | 'role'
> {
  level: number;
}

export interface IFriendLists {
  friends: IFriend[];
  incoming: IFriend[];
  outgoing: IFriend[];
  blocked: IFriend[];
}

export type FriendActionType =
  'add' | 'accept' | 'remove' | 'block' | 'unblock';

export type FriendRelationType =
  'none' | 'friend' | 'incoming' | 'outgoing' | 'blocked';

/** Ids of the friends in the game and the lakes they are at. */
export type FriendsOnlineType = Record<string, string | null>;

export interface IDirectMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
  readAt?: string | null;
}

export interface IIncomingDirectMessage extends IDirectMessage {
  recipientId: string;
}

/** With whom the player talks. */
export type ConversationType = Pick<IFriend, 'id' | 'username'>;
