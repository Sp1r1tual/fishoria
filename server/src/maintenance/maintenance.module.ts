import { Module } from '@nestjs/common';

import { MaintenanceEntity } from './entities/maintenance.entity';
import { ReportEntity } from './entities/report.entity';
import { MaintenanceController } from './maintenance.controller';
import { MaintenanceService } from './maintenance.service';
import { ReportService } from './report.service';

@Module({
  controllers: [MaintenanceController],
  providers: [
    MaintenanceService,
    MaintenanceEntity,
    ReportService,
    ReportEntity,
  ],
  exports: [ReportEntity],
})
export class MaintenanceModule {}
