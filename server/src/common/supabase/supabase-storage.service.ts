import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const AVATARS_BUCKET = 'avatars';
const LIST_PAGE = 1000;

@Injectable()
export class SupabaseStorageService {
  private readonly supabase: SupabaseClient;
  private readonly logger = new Logger(SupabaseStorageService.name);

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>('SUPABASE_URL')!;
    const serviceKey = this.configService.get<string>(
      'SUPABASE_SERVICE_ROLE_KEY',
    )!;

    this.supabase = createClient(url, serviceKey);
  }

  async listAvatars(): Promise<string[]> {
    const names: string[] = [];
    for (;;) {
      const { data, error } = await this.supabase.storage
        .from(AVATARS_BUCKET)
        .list('', { limit: LIST_PAGE, offset: names.length });
      if (error) throw error;

      names.push(...data.map(({ name }) => name));
      if (data.length < LIST_PAGE) return names;
    }
  }

  async removeAvatars(names: string[]): Promise<number> {
    const { data, error } = await this.supabase.storage
      .from(AVATARS_BUCKET)
      .remove(names);
    if (error) throw error;
    return data.length;
  }

  async uploadAvatarFromBuffer(
    userId: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string | null> {
    try {
      const ext = contentType.includes('png')
        ? 'png'
        : contentType.includes('gif')
          ? 'gif'
          : contentType.includes('jpeg')
            ? 'jpeg'
            : 'webp';
      const filePath = `${userId}.${ext}`;

      const { error } = await this.supabase.storage
        .from(AVATARS_BUCKET)
        .upload(filePath, buffer, {
          cacheControl: '3600',
          contentType,
          upsert: true,
        });

      if (error) {
        this.logger.error(
          `Failed to upload avatar to storage: ${error.message}`,
        );
        return null;
      }

      const { data: urlData } = this.supabase.storage
        .from(AVATARS_BUCKET)
        .getPublicUrl(filePath);

      return `${urlData.publicUrl}?t=${Date.now()}`;
    } catch (error) {
      this.logger.error('Error uploading avatar from buffer:', error);
      return null;
    }
  }
}
