import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class JoinTeamDto {
  @ApiProperty({ example: 'E8CBC-P3JO-MMAZ' })
  @IsString()
  @MinLength(4)
  @MaxLength(32)
  code!: string;
}
