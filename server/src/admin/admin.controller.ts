import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import * as express from 'express';
import { Throttle } from '@nestjs/throttler';

import { AdminService } from './admin.service';
import { ClosureService } from '../closure/closure.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { GetUserId } from '../auth/decorators/get-user-id.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { OpenWhenClosed } from '../closure/decorators/open-when-closed.decorator';

import { getAdminDashboardTemplate } from './templates/admin-dashboard.template';
import { getAdminLoginTemplate } from './templates/admin-login.template';
import { BanUserDto } from './dto/ban-user.dto';
import { UnbanUserDto } from './dto/unban-user.dto';
import { FindPlayersDto } from './dto/find-players.dto';
import { CloseGameDto } from '../closure/dto/close-game.dto';

@OpenWhenClosed()
@Throttle({ default: { limit: 100, ttl: 60000 } })
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly closureService: ClosureService,
  ) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async getDashboard(
    @Req() req: express.Request,
    @Res() res: express.Response,
  ) {
    const user = req.user as { role?: string } | null | undefined;

    res.setHeader('Cache-Control', 'no-store');

    if (user?.role !== 'MODERATOR') {
      res.send(
        getAdminLoginTemplate({
          isPlayer: !!user,
          canRefresh: !user && !!req.cookies?.Refresh,
        }),
      );
      return;
    }

    // The works may be on the database: the page must still open the game.
    const stats = await this.adminService.getStats().catch(() => null);
    res.send(getAdminDashboardTemplate(stats, this.adminService.getDocFiles()));
  }

  @Get('api/docs-content/:filename')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async getDocContent(@Param('filename') filename: string) {
    return await this.adminService.getRenderedDoc(filename);
  }

  @Get('api/players')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async findPlayers(@Query() { query, banned }: FindPlayersDto) {
    return await this.adminService.findPlayers(query, banned);
  }

  @Post('closure')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async closeGame(@Body() dto: CloseGameDto) {
    return { closure: await this.closureService.close(dto) };
  }

  @Post('closure/end')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async openGame() {
    await this.closureService.open();
    return { closure: null };
  }

  @Post('ban')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async banUser(@Body() dto: BanUserDto, @GetUserId() moderatorId: string) {
    return await this.adminService.banUser(
      dto.userId,
      dto.reason,
      moderatorId,
      dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    );
  }

  @Post('unban')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  async unbanUser(@Body() dto: UnbanUserDto) {
    return await this.adminService.unbanUser(dto.userId);
  }
}
