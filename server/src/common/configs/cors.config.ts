import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';

export function getCorsConfig(configService: ConfigService): CorsOptions {
  const clientUrl =
    configService.get<string>('CLIENT_URL') ?? 'http://localhost:5173';
  const apiUrl =
    configService.get<string>('API_URL') ?? 'http://localhost:5000';

  const allowedOrigins = [clientUrl, apiUrl].filter(Boolean);

  return {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        // An error, not `false`: with `false` the request would still reach
        // the handler, only without CORS headers on the response.
        callback(new ForbiddenException(`Origin not allowed: ${origin}`));
      }
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'x-xsrf-token'],
  };
}
