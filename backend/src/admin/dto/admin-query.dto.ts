import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HackathonStatus,
  SubmissionStatus,
  UserRole,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class UpdateHackathonStatusDto {
  @ApiProperty({ enum: HackathonStatus })
  @IsEnum(HackathonStatus)
  status!: HackathonStatus;
}

export class QueryAdminSubmissionsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SubmissionStatus })
  @IsOptional()
  @IsEnum(SubmissionStatus)
  status?: SubmissionStatus;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  hackathonId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  challengeId?: number;
}

export class QueryAdminListDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'hackathon' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}

export class QueryAdminResourcesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'guide' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;

  @ApiPropertyOptional({ example: 'document' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;
}
