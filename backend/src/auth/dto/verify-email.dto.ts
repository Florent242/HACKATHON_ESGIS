import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ description: 'Token reçu par email' })
  @IsString()
  @MinLength(10)
  @MaxLength(255)
  token!: string;
}
