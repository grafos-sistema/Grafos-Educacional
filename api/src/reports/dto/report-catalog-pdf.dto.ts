import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
} from 'class-validator';
import { ReportCatalogQueryDto } from './report-catalog-query.dto';

export class ReportCatalogPdfDto extends ReportCatalogQueryDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    maxItems: 16,
    description: 'Relatórios do catálogo que serão reunidos no documento.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(16)
  @IsString({ each: true })
  reportIds!: string[];

  @ApiPropertyOptional({ enum: ['portrait', 'landscape'], default: 'landscape' })
  @IsOptional()
  @IsIn(['portrait', 'landscape'])
  orientation?: 'portrait' | 'landscape';
}
