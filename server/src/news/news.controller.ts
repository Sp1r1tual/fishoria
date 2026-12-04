import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Param,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';

import { NewsService } from './news.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { normalizeLanguage } from '../common/utils/language.util';
import { CreateNewsDto } from './dto/create-news.dto';

@Throttle({ default: { limit: 100, ttl: 60000 } })
@Controller('news')
export class NewsController {
  constructor(private readonly newsService: NewsService) {}

  @Get()
  getAllNews(
    @Query('lang') lang?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : NaN;
    const limitNum = limit ? parseInt(limit, 10) : NaN;
    const hasPaging = Number.isFinite(pageNum) && Number.isFinite(limitNum);

    return this.newsService.getAllNews(
      normalizeLanguage(lang),
      hasPaging ? Math.max(1, pageNum) : undefined,
      hasPaging ? Math.min(50, Math.max(1, limitNum)) : undefined,
    );
  }

  @Get(':id')
  getNewsById(@Param('id') id: string, @Query('lang') lang?: string) {
    return this.newsService.getNewsById(id, normalizeLanguage(lang));
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('MODERATOR')
  @Post()
  createNews(
    @Body()
    data: CreateNewsDto,
  ) {
    return this.newsService.createNews(data);
  }
}
