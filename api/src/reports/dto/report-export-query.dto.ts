import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsIn, IsOptional } from 'class-validator';
import { ReportScopeQueryDto } from './report-scope-query.dto';

export class ReportExportQueryDto extends ReportScopeQueryDto {
  @ApiPropertyOptional({ enum: ['students', 'grades', 'attendance', 'all'], default: 'grades' })
  @IsOptional()
  @IsIn(['students', 'grades', 'attendance', 'all'])
  tab?: 'students' | 'grades' | 'attendance' | 'all';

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
