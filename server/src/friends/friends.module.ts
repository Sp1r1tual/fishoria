import { Module } from '@nestjs/common';

import { FriendsController } from './friends.controller';
import { FriendsService } from './friends.service';
import { FriendsEntity } from './entities/friends.entity';

@Module({
  controllers: [FriendsController],
  providers: [FriendsService, FriendsEntity],
})
export class FriendsModule {}
