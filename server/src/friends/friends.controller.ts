import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { FriendsService } from './friends.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUserId } from '../auth/decorators/get-user-id.decorator';
import { FriendDto } from './dto/friend.dto';
import { SearchPlayersDto } from './dto/search-players.dto';

@UseGuards(JwtAuthGuard)
@Throttle({ default: { limit: 100, ttl: 60000 } })
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  getFriends(@GetUserId() userId: string) {
    return this.friendsService.getFriends(userId);
  }

  @Throttle({ default: { limit: 40, ttl: 60000 } })
  @Get('search')
  search(@GetUserId() userId: string, @Query() { query }: SearchPlayersDto) {
    return this.friendsService.search(userId, query);
  }

  @Get(':userId/stats')
  getStats(
    @GetUserId() userId: string,
    @Param('userId', new ParseUUIDPipe()) friendId: string,
  ) {
    return this.friendsService.getStats(userId, friendId);
  }

  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('add')
  @HttpCode(200)
  add(@GetUserId() userId: string, @Body() dto: FriendDto) {
    return this.friendsService.add(userId, dto.userId);
  }

  @Post('accept')
  @HttpCode(200)
  accept(@GetUserId() userId: string, @Body() dto: FriendDto) {
    return this.friendsService.accept(userId, dto.userId);
  }

  @Post('remove')
  @HttpCode(200)
  remove(@GetUserId() userId: string, @Body() dto: FriendDto) {
    return this.friendsService.remove(userId, dto.userId);
  }

  @Post('block')
  @HttpCode(200)
  block(@GetUserId() userId: string, @Body() dto: FriendDto) {
    return this.friendsService.block(userId, dto.userId);
  }

  @Post('unblock')
  @HttpCode(200)
  unblock(@GetUserId() userId: string, @Body() dto: FriendDto) {
    return this.friendsService.unblock(userId, dto.userId);
  }
}
