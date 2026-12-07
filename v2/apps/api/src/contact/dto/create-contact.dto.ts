import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateContactDto {
  @ApiProperty({ example: 'Awa Diallo' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'awa.diallo@example.com' })
  @IsEmail({}, { message: 'Adresse email invalide' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Question sur le hackathon de décembre' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  subject!: string;

  @ApiProperty({
    example: 'Bonjour, je souhaiterais connaître les modalités d’inscription.',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message!: string;
}
