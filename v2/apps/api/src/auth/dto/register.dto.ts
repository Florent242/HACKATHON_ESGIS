import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'jean_dupont' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message:
      "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores",
  })
  username!: string;

  @ApiProperty({ example: 'Jean Dupont' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  fullname!: string;

  @ApiProperty({ example: 'jean.dupont@example.com' })
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'MotDePasse123!', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message:
      'Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre',
  })
  password!: string;

  @ApiProperty({ example: 'ESGIS', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(35)
  school?: string;

  @ApiProperty({ example: 'Développement web', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(85)
  specialComp?: string;

  @ApiProperty({ example: 'Licence 3', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  studyLevel?: string;

  @ApiProperty({ example: '+2290199871267', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  number?: string;
}
