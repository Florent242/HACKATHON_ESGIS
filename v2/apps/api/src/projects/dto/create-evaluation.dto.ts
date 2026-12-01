import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateEvaluationDto {
  @ApiProperty({ example: 85, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  score!: number;

  @ApiProperty({ example: 'Qualité du code et pertinence de la solution' })
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  criteria!: string;

  @ApiPropertyOptional({ example: 'Très bonne architecture, documentation à compléter.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  comments?: string;
}
