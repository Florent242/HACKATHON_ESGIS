import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CheckUsernameDto {
  @ApiProperty({ example: 'hacker2026' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  username!: string;
}
