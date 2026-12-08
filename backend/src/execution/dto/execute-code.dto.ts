import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'c',
  'cpp',
  'php',
  'bash',
  'go',
  'rust',
] as const;

export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export class ExecuteCodeDto {
  @ApiProperty({ enum: SUPPORTED_LANGUAGES, example: 'python' })
  @IsIn(SUPPORTED_LANGUAGES)
  language!: SupportedLanguage;

  @ApiProperty({
    example: 'print("Hello from EsgisHub")',
    description: 'Code source à exécuter',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(100_000)
  sourceCode!: string;

  @ApiPropertyOptional({ example: '', description: 'Entrée standard' })
  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  stdin?: string;
}
