import { Controller, Get, UseGuards } from '@nestjs/common';

import { OpenWhenClosed } from '../closure/decorators/open-when-closed.decorator';
import { CronGuard } from '../common/guards/cron.guard';
import { MaintenanceService } from './maintenance.service';
import { ReportService } from './report.service';

/** The host calls these on schedule: see `schedules` in vercel.json. */
@OpenWhenClosed()
@UseGuards(CronGuard)
@Controller('maintenance')
export class MaintenanceController {
  constructor(
    private readonly maintenanceService: MaintenanceService,
    private readonly reportService: ReportService,
  ) {}

  @Get('activation-reminders')
  sendActivationReminders() {
    return this.maintenanceService.sendActivationReminders();
  }

  @Get('old-avatars')
  removeOldAvatars() {
    return this.maintenanceService.removeOldAvatars();
  }

  @Get('weekly-report')
  sendWeeklyReport() {
    return this.reportService.sendWeekly();
  }
}
