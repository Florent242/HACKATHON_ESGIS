import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubmissionStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class ReviewSubmissionDto {
  @ApiProperty({
    enum: [SubmissionStatus.active, SubmissionStatus.rejected],
    example: SubmissionStatus.active,
  })
  @IsEnum(SubmissionStatus)
  status!: SubmissionStatus;

  @ApiPropertyOptional({ example: 100, minimum: 0, maximum: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  points?: number;
}
