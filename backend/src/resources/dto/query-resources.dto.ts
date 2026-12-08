import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { RESOURCE_TYPES } from './create-resource.dto';

export class QueryResourcesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: RESOURCE_TYPES })
  @IsOptional()
  @IsIn(RESOURCE_TYPES)
  type?: string;

  @ApiPropertyOptional({ example: 'guide' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
