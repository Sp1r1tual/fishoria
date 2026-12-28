import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { ClosureController } from './closure.controller';
import { ClosureService } from './closure.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [ClosureController],
  providers: [ClosureService],
  exports: [ClosureService, JwtModule],
})
export class ClosureModule {}
