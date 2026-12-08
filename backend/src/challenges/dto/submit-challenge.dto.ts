import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitChallengeDto {
  @ApiProperty({
    example: 'ESGIS{fl4g_d3_c0t0n0u}',
    description: 'Réponse, code ou flag soumis pour ce challenge',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(50000)
  submissionValue!: string;
}
