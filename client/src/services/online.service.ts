import { $onlineApi } from '@/http/axios';

export class OnlineService {
  /** The server falls asleep without requests and takes about 35 s to wake. */
  static wake(): void {
    $onlineApi.get('/status').catch(() => {});
  }
}
