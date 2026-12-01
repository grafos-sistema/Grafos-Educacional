import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { ReportScopeQueryDto } from './report-scope-query.dto';

export class ReportExportQueryDto extends ReportScopeQueryDto {
  @ApiPropertyOptional({ enum: ['grades', 'attendance'], default: 'grades' })
  @IsOptional()
  @IsIn(['grades', 'attendance'])
  tab?: 'grades' | 'attendance';

  @ApiPropertyOptional({
    enum: ['portrait', 'landscape'],
    default: 'landscape',
  })
  @IsOptional()
  @IsIn(['portrait', 'landscape'])
  orientation?: 'portrait' | 'landscape';

  @ApiPropertyOptional({ description: 'Start date in YYYY-MM-DD format' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date in YYYY-MM-DD format' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
