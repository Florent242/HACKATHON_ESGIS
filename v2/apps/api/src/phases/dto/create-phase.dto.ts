import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PhaseType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreatePhaseDto {
  @ApiProperty({ example: 'Phase de développement' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ enum: PhaseType, default: PhaseType.open })
  @IsOptional()
  @IsEnum(PhaseType)
  phaseType?: PhaseType;

  @ApiProperty({ example: '2026-03-13T08:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  start!: Date;

  @ApiProperty({ example: '2026-03-15T18:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  end!: Date;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  frozenLeaderboard?: boolean;
}
