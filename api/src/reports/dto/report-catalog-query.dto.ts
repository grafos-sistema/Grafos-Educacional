import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { ReportScopeQueryDto } from './report-scope-query.dto';

export class ReportCatalogQueryDto extends ReportScopeQueryDto {
  @ApiPropertyOptional({
    description: 'First day in the report date range',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Last day in the report date range',
    example: '2026-12-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ enum: ['enrollment', 'attendance', 'transfer'] })
  @IsOptional()
  @IsIn(['enrollment', 'attendance', 'transfer'])
  declarationType?: 'enrollment' | 'attendance' | 'transfer';
}
