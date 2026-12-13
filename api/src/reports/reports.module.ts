import { Module } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { ReportsCatalogService } from './reports-catalog.service';

@Module({
  imports: [PrismaModule],
  controllers: [ReportsController],
  providers: [ReportsService, ReportsCatalogService],
  exports: [ReportsService, ReportsCatalogService],
})
export class ReportsModule {}
