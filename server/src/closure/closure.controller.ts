import { Controller, Get } from '@nestjs/common';

import { ClosureService } from './closure.service';
import { OpenWhenClosed } from './decorators/open-when-closed.decorator';

@OpenWhenClosed()
@Controller('closure')
export class ClosureController {
  constructor(private readonly closureService: ClosureService) {}

  /** `null` while the game is open and no works are planned. */
  @Get()
  async getClosure() {
    return { closure: await this.closureService.getStatus() };
  }
}
