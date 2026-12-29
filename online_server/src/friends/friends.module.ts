import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { FriendsGateway } from './friends.gateway';
import { FriendsService } from './friends.service';

@Module({
  imports: [AuthModule],
  providers: [FriendsService, FriendsGateway],
  exports: [FriendsService],
})
export class FriendsModule {}
