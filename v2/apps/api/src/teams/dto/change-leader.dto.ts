import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

export class ChangeLeaderDto {
  @ApiProperty({ example: 2, description: "Nouveau leader (membre de l'équipe)" })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId!: number;
}
