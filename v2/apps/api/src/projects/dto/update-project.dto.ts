import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateProjectDto {
  @ApiPropertyOptional({ example: 'EsgisHub Mobile' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 'Application mobile de suivi des hackathons.' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  description?: string;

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

  @ApiPropertyOptional({ example: '1.1' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version?: string;
}
