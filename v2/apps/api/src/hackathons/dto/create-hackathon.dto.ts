import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { HackathonStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateHackathonDto {
  @ApiProperty({ example: 'Hackathon ESGIS 2026' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: '48h pour construire des solutions innovantes.' })
  @IsString()
  @MinLength(3)
  description!: string;

  @ApiProperty({ example: '2026-03-13T08:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  startDate!: Date;

  @ApiProperty({ example: '2026-03-15T18:00:00.000Z' })
  @Type(() => Date)
  @IsDate()
  endDate!: Date;

  @ApiPropertyOptional({ example: 'ESGIS, Cotonou' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ example: 20, minimum: 1, maximum: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxTeams?: number;

  @ApiPropertyOptional({ example: 4, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  maxTeamMembers?: number;

  @ApiProperty({ example: 'Un projet par équipe, code original obligatoire.' })
  @IsString()
  @MinLength(3)
  rules!: string;

  @ApiPropertyOptional({ example: '1er : 500 000 FCFA' })
  @IsOptional()
  @IsString()
  prizes?: string;

  @ApiPropertyOptional({
    enum: HackathonStatus,
    default: HackathonStatus.active,
  })
  @IsOptional()
  @IsEnum(HackathonStatus)
  status?: HackathonStatus;
}
