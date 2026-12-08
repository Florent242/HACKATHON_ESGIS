import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryHackersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'esgis' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ example: 'ESGIS' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  school?: string;
}
