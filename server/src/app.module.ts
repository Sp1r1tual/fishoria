import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ZodValidationPipe } from 'nestjs-zod';

import { ShopModule } from './shop/shop.module';
import { AuthModule } from './auth/auth.module';
import { PlayerModule } from './player/player.module';
import { InventoryModule } from './inventory/inventory.module';
import { GameModule } from './game/game.module';
import { NewsModule } from './news/news.module';
import { NewsletterModule } from './newsletter/newsletter.module';
import { QuestModule } from './quest/quest.module';
import { MailModule } from './mail/mail.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { PrismaModule } from './common/prisma/prisma.module';
import { RedisModule } from './common/redis/redis.module';
import { RedisService } from './common/redis/redis.service';
import { BansModule } from './common/bans/bans.module';
import { SharedThrottlerStorage } from './common/throttler/shared-throttler.storage';
import { AchievementsModule } from './achievements/achievements.module';
import { SupabaseModule } from './common/supabase/supabase.module';
import { AdminModule } from './admin/admin.module';
import { ClosureModule } from './closure/closure.module';
import { FriendsModule } from './friends/friends.module';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { CsrfMiddleware } from './auth/middlewares/csrf.middleware';
import { CsrfGuard } from './auth/guards/csrf.guard';
import { ClosureGuard } from './closure/closure.guard';

import { validateEnv } from './common/configs/env.validation';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRootAsync({
      inject: [RedisService],
      useFactory: (redis: RedisService) => ({
        throttlers: [{ ttl: 60000, limit: 100 }],
        storage: new SharedThrottlerStorage(redis),
      }),
    }),
    PrismaModule,
    RedisModule,
    BansModule,
    ClosureModule,
    SupabaseModule,
    MailModule,
    ShopModule,
    AuthModule,
    AdminModule,
    PlayerModule,
    FriendsModule,
    InventoryModule,
    GameModule,
    NewsModule,
    NewsletterModule,
    MaintenanceModule,
    QuestModule,
    AchievementsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      // Validate every `@Body() dto: SomeZodDto` even when a controller
      // forgets to pass its own ZodValidationPipe.
      provide: APP_PIPE,
      useClass: ZodValidationPipe,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ClosureGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CsrfMiddleware).forRoutes('*');
  }
}
