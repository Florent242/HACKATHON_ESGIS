import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AddTeamMemberDto {
  @ApiProperty({
    example: 'jean.dupont@example.com',
    description: 'Email ou nom d’utilisateur du participant à ajouter',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  identifier!: string;
}
