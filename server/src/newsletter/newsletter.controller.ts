import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ZodValidationPipe } from 'nestjs-zod';

import { GetUserId } from '../auth/decorators/get-user-id.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { NewsletterService } from './newsletter.service';
import { getUnsubscribePage } from './unsubscribe-page';

@Controller('newsletter')
export class NewsletterController {
  constructor(
    private readonly newsletterService: NewsletterService,
    private readonly configService: ConfigService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  getSubscription(@GetUserId() userId: string) {
    return this.newsletterService.getSubscription(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  updateSubscription(
    @GetUserId() userId: string,
    @Body(new ZodValidationPipe(UpdateSubscriptionDto))
    { isSubscribed }: UpdateSubscriptionDto,
  ) {
    return this.newsletterService.updateSubscription(userId, isSubscribed);
  }

  @Get('unsubscribe')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async showUnsubscribe(
    @Query('user') userId = '',
    @Query('token') token = '',
  ) {
    const language = await this.newsletterService.checkUnsubscribeLink(
      userId,
      token,
    );
    return this.getPage(language, false);
  }

  @Post('unsubscribe')
  @HttpCode(200)
  @Header('Content-Type', 'text/html; charset=utf-8')
  async unsubscribe(@Query('user') userId = '', @Query('token') token = '') {
    const language = await this.newsletterService.checkUnsubscribeLink(
      userId,
      token,
    );
    await this.newsletterService.unsubscribe(userId);
    return this.getPage(language, true);
  }

  /** The host calls it once a day: see `crons` in vercel.json. */
  @Get('send')
  sendDue(@Headers('authorization') authorization?: string) {
    if (!this.newsletterService.isCronRequest(authorization)) {
      throw new NotFoundException();
    }
    return this.newsletterService.sendDue();
  }

  private getPage(language: string, isDone: boolean): string {
    return getUnsubscribePage({
      language,
      isDone,
      siteUrl: this.configService.get<string>('CLIENT_URL')!,
    });
  }
}
