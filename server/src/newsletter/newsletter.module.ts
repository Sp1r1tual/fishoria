import { Module } from '@nestjs/common';

import { ClosureModule } from '../closure/closure.module';
import { NewsletterEntity } from './entities/newsletter.entity';
import { NewsletterController } from './newsletter.controller';
import { NewsletterService } from './newsletter.service';

@Module({
  imports: [ClosureModule],
  controllers: [NewsletterController],
  providers: [NewsletterService, NewsletterEntity],
})
export class NewsletterModule {}
