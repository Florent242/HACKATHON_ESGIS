import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class ValidateFlagDto {
  @ApiProperty({ example: 'ESGIS{fl4g_d3_c0t0n0u}' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  value!: string;
}
