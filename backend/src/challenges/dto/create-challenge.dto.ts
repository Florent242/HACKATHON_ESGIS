import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChallengeDifficulty } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateChallengeDto {
  @ApiProperty({ example: 'Injecter la base de données' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ example: 'web' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  type?: string;

  @ApiProperty({ example: 100, minimum: 0, maximum: 10000 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10000)
  points!: number;

  @ApiProperty({ example: "Trouvez le flag caché dans l'application." })
  @IsString()
  @MinLength(3)
  description!: string;

  @ApiProperty({ enum: ChallengeDifficulty })
  @IsEnum(ChallengeDifficulty)
  difficulty!: ChallengeDifficulty;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  hackathonId!: number;

  @ApiPropertyOptional({ example: ['PHP', 'MySQL'], type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  technologies?: string[];
}
