import { Global, Module } from '@nestjs/common';

import { BanService } from './ban.service';

@Global()
@Module({
  providers: [BanService],
  exports: [BanService],
})
export class BansModule {}
