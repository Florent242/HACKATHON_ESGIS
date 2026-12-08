import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Jean Dupont' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  fullname?: string;

  @ApiPropertyOptional({ example: 'ESGIS' })
  @IsOptional()
  @IsString()
  @MaxLength(35)
  school?: string;

  @ApiPropertyOptional({ example: 'Développement web' })
  @IsOptional()
  @IsString()
  @MaxLength(85)
  specialComp?: string;

  @ApiPropertyOptional({ example: 'Licence 3' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  studyLevel?: string;

  @ApiPropertyOptional({ example: '+2290199871267' })
  @IsOptional()
  @IsString()
  @Matches(/^[+]?[0-9]{8,15}$/, {
    message: 'Le numéro de téléphone est invalide',
  })
  number?: string;

  @ApiPropertyOptional({ example: 'Passionné de cybersécurité' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;

  @ApiPropertyOptional({ example: 'https://github.com/jean' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  githubUrl?: string;

  @ApiPropertyOptional({ example: 'https://www.linkedin.com/in/jean' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  linkedinUrl?: string;

  @ApiPropertyOptional({ example: 'https://cdn.example.com/avatar.png' })
  @IsOptional()
  @IsUrl()
  @MaxLength(255)
  profilePicture?: string;
}
