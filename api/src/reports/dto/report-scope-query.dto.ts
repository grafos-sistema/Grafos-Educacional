import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class ReportScopeQueryDto {
  @ApiPropertyOptional({ description: 'Municipality ID for global reports' })
  @IsOptional()
  @IsUUID()
  institutionId?: string;

  @ApiPropertyOptional({ description: 'School or annex ID for global reports' })
  @IsOptional()
  @IsUUID()
  institutionUnitId?: string;

  @ApiPropertyOptional({ description: 'Filter by class ID' })
  @IsOptional()
  @IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Filter by subject ID' })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiPropertyOptional({ description: 'Filter by academic period ID' })
  @IsOptional()
  @IsUUID()
  academicPeriodId?: string;

  @ApiPropertyOptional({ description: 'Filter by academic year ID' })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Filter by student ID' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Filter by teacher ID' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiPropertyOptional({
    description:
      'Education level from the course, such as Fundamental or Médio',
  })
  @IsOptional()
  @IsString()
  educationLevel?: string;

  @ApiPropertyOptional({
    enum: ['monthly', 'bimonthly', 'annual'],
    description: 'Period view used by the report',
  })
  @IsOptional()
  @IsIn(['monthly', 'bimonthly', 'annual'])
  periodMode?: 'monthly' | 'bimonthly' | 'annual';

  @ApiPropertyOptional({
    description: 'Reference month for a monthly report (YYYY-MM)',
    example: '2026-12',
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/)
  month?: string;

  @ApiPropertyOptional({
    description: 'Page number for paginated report tables',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Number of rows per report page (maximum 50)',
    minimum: 1,
    maximum: 50,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;

  @ApiPropertyOptional({
    description: 'Page number for the classes overview list',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  classesPage?: number;

  @ApiPropertyOptional({
    description: 'Page number for the teachers overview list',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  teachersPage?: number;
}
