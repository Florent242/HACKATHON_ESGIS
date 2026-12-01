import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'EsgisHub Mobile' })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 'Application mobile de suivi des hackathons.' })
  @IsString()
  @MinLength(3)
  description!: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  teamId!: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  hackathonId!: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  challengeId!: number;

  @ApiPropertyOptional({ example: 'https://github.com/team/project' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  repositoryUrl?: string;

  @ApiPropertyOptional({ example: 'https://project.example.com' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  demoUrl?: string;

  @ApiPropertyOptional({ example: 'https://docs.example.com' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  documentationUrl?: string;

  @ApiPropertyOptional({ example: 'React Native, NestJS' })
  @IsOptional()
  @IsString()
  technologies?: string;

  @ApiPropertyOptional({ example: '1.0' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version?: string;
}
