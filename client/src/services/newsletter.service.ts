import { $mainApi } from '@/http/axios';

export interface INewsletterSubscription {
  isSubscribed: boolean;
}

export class NewsletterService {
  static async getSubscription(): Promise<INewsletterSubscription> {
    const { data } = await $mainApi.get<INewsletterSubscription>(
      '/newsletter',
      { showsOwnErrors: true },
    );
    return data;
  }

  static async updateSubscription(
    isSubscribed: boolean,
  ): Promise<INewsletterSubscription> {
    const { data } = await $mainApi.post<INewsletterSubscription>(
      '/newsletter',
      { isSubscribed },
    );
    return data;
  }
}
