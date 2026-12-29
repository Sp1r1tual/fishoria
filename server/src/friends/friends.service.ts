import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { FoundPlayer, FriendsEntity } from './entities/friends.entity';

/** Friends and sent requests together. */
const MAX_FRIENDS = 100;
const SEARCH_LIMIT = 20;

const mapPlayer = ({ profile, ...user }: FoundPlayer) => ({
  ...user,
  level: profile?.level ?? 1,
});

type Friend = ReturnType<typeof mapPlayer>;

export interface IFriendLists {
  friends: Friend[];
  incoming: Friend[];
  outgoing: Friend[];
  blocked: Friend[];
}

@Injectable()
export class FriendsService {
  constructor(private readonly friendsEntity: FriendsEntity) {}

  async getFriends(userId: string): Promise<IFriendLists> {
    const [rows, blocked] = await Promise.all([
      this.friendsEntity.findAll(userId),
      this.friendsEntity.findBlocked(userId),
    ]);
    const lists: IFriendLists = {
      friends: [],
      incoming: [],
      outgoing: [],
      blocked: blocked.map(mapPlayer),
    };

    for (const row of rows) {
      const other = mapPlayer(row.userAId === userId ? row.userB : row.userA);
      if (row.acceptedAt) lists.friends.push(other);
      else if (row.requestedById === userId) lists.outgoing.push(other);
      else lists.incoming.push(other);
    }
    return lists;
  }

  async search(userId: string, query: string): Promise<Friend[]> {
    const players = await this.friendsEntity.search(
      userId,
      query,
      SEARCH_LIMIT,
    );
    return players.map(mapPlayer);
  }

  /** Asks the other player, or agrees if they have asked first. */
  async add(userId: string, otherId: string): Promise<IFriendLists> {
    if (userId === otherId) {
      throw new BadRequestException('friends.errors.self');
    }

    const known = await this.friendsEntity.find(userId, otherId);
    if (!known) {
      if (!(await this.friendsEntity.isPlayer(otherId))) {
        throw new NotFoundException('friends.errors.notFound');
      }
      if (await this.friendsEntity.isBlocked(userId, otherId)) {
        throw new BadRequestException('friends.errors.unavailable');
      }
      if ((await this.friendsEntity.count(userId)) >= MAX_FRIENDS) {
        throw new BadRequestException('friends.errors.limit');
      }
    }

    // Both may ask at the same moment: the second one agrees then.
    if (known || !(await this.friendsEntity.create(userId, otherId))) {
      await this.friendsEntity.accept(userId, otherId);
    }
    return this.getFriends(userId);
  }

  async accept(userId: string, requesterId: string): Promise<IFriendLists> {
    if (!(await this.friendsEntity.accept(userId, requesterId))) {
      const known = await this.friendsEntity.find(userId, requesterId);
      if (!known?.acceptedAt) {
        throw new NotFoundException('friends.errors.noRequest');
      }
    }
    return this.getFriends(userId);
  }

  /** Ends a friendship, refuses a request or takes one's own back. */
  async remove(userId: string, otherId: string): Promise<IFriendLists> {
    await this.friendsEntity.remove(userId, otherId);
    return this.getFriends(userId);
  }

  async block(userId: string, otherId: string): Promise<IFriendLists> {
    if (userId === otherId) {
      throw new BadRequestException('friends.errors.self');
    }
    if (!(await this.friendsEntity.isPlayer(otherId))) {
      throw new NotFoundException('friends.errors.notFound');
    }
    await this.friendsEntity.block(userId, otherId);
    return this.getFriends(userId);
  }

  async unblock(userId: string, otherId: string): Promise<IFriendLists> {
    await this.friendsEntity.unblock(userId, otherId);
    return this.getFriends(userId);
  }

  /** The catches of a friend by lakes, to compare with one's own. */
  async getStats(userId: string, friendId: string) {
    const known = await this.friendsEntity.find(userId, friendId);
    if (!known?.acceptedAt) {
      throw new NotFoundException('friends.errors.notFriends');
    }
    return this.friendsEntity.findStats(friendId);
  }
}
