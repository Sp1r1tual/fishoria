import { Injectable, NotFoundException } from '@nestjs/common';
import { News, NewsTranslation, Prisma } from '@prisma/client';

import { RedisService } from '../common/redis/redis.service';
import { SUPPORTED_LANGUAGES } from '../common/utils/language.util';
import { NewsEntity } from './entities/news.entity';

export interface ILocalizedNews {
  id: string;
  imageUrl: string | null;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
  title: string;
  content: string;
}

const NEWS_CACHE_TTL = 600;

@Injectable()
export class NewsService {
  constructor(
    private readonly newsEntity: NewsEntity,
    private readonly redis: RedisService,
  ) {}

  async getAllNews(language: string = 'en', page?: number, limit?: number) {
    const cacheKey = `cache:news:${language}`;

    let result = await this.redis.getCached<ILocalizedNews[]>(cacheKey);

    if (!Array.isArray(result)) {
      const news = await this.newsEntity.findPublished(language);
      result = news.map((item) => this.mapLocalized(item));

      await this.redis.setCached(cacheKey, result, NEWS_CACHE_TTL);
    }

    if (page !== undefined && limit !== undefined) {
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedData = result.slice(startIndex, endIndex);
      return {
        data: paginatedData,
        hasMore: endIndex < result.length,
      };
    }

    return result;
  }

  async getNewsById(id: string, language: string = 'en') {
    const item = await this.newsEntity.findPublishedById(id, language);
    if (!item) throw new NotFoundException('News not found');

    return this.mapLocalized(item);
  }

  private mapLocalized(item: News & { translations?: NewsTranslation[] }) {
    const translation = item.translations?.[0];

    return {
      id: item.id,
      imageUrl: item.imageUrl,
      isPublished: item.isPublished,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      title: translation?.title || '',
      content: translation?.content || '',
    };
  }

  async createNews(data: {
    title: Partial<Record<string, string>>;
    content: Partial<Record<string, string>>;
    imageUrl?: string;
    isPublished?: boolean;
  }) {
    const languages = Object.keys(data.title).filter(
      (lang) => data.title[lang],
    );
    const createInput: Prisma.NewsCreateInput = {
      imageUrl: data.imageUrl,
      isPublished: data.isPublished,
      translations: {
        create: languages.map((lang) => ({
          language: lang,
          title: data.title[lang] ?? '',
          content: data.content[lang] ?? '',
        })),
      },
    };

    const created = await this.newsEntity.create(createInput);

    // Every language lists every published item, translated or not.
    for (const lang of SUPPORTED_LANGUAGES) {
      await this.redis.del(`cache:news:${lang}`).catch(() => null);
    }

    return created;
  }
}
