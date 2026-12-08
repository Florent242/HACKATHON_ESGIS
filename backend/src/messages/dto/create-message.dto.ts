import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateMessageDto {
  @ApiProperty({ example: 'Quelqu’un a un indice pour le challenge web ?' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  message!: string;
}
