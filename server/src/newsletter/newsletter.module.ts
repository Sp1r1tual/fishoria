import { Module } from '@nestjs/common';

import { NewsletterEntity } from './entities/newsletter.entity';
import { NewsletterController } from './newsletter.controller';
import { NewsletterService } from './newsletter.service';

@Module({
  controllers: [NewsletterController],
  providers: [NewsletterService, NewsletterEntity],
})
export class NewsletterModule {}
