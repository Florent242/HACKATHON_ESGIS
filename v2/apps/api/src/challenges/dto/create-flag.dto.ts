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

export class CreateFlagDto {
  @ApiProperty({ example: 'flag-principal' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 'ESGIS{fl4g_d3_c0t0n0u}' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  value!: string;

  @ApiProperty({ example: 50, minimum: 0, maximum: 10000 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  points!: number;

  @ApiPropertyOptional({ example: 'Flag du formulaire de connexion' })
  @IsOptional()
  @IsString()
  description?: string;
}
