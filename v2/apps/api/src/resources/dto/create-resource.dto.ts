import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from 'class-validator';

export const RESOURCE_TYPES = [
  'document',
  'video',
  'lien',
  'outil',
  'autre',
] as const;

export class CreateResourceDto {
  @ApiProperty({ example: 'Guide de démarrage' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ example: 'Documentation officielle du hackathon.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: RESOURCE_TYPES, example: 'document' })
  @IsIn(RESOURCE_TYPES)
  type!: string;

  @ApiProperty({ example: 'https://example.com/guide.pdf' })
  @IsUrl()
  @MaxLength(500)
  url!: string;
}
