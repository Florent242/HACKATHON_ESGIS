import { ApiPropertyOptional } from '@nestjs/swagger';
import { HackathonStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryHackathonsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: HackathonStatus })
  @IsOptional()
  @IsEnum(HackathonStatus)
  status?: HackathonStatus;

  @ApiPropertyOptional({ example: 'esgis' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}
