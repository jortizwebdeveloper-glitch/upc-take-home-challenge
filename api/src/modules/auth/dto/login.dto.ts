import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@prueba.local' })
  @IsString({ message: 'El usuario debe ser texto.' })
  @IsNotEmpty({ message: 'El usuario es obligatorio.' })
  @MaxLength(254, {
    message: 'El usuario no puede tener más de 254 caracteres.',
  })
  readonly username!: string;

  @ApiProperty({ example: 'Admin123!', format: 'password' })
  @IsString({ message: 'La contraseña debe ser texto.' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  @MaxLength(256, {
    message: 'La contraseña no puede tener más de 256 caracteres.',
  })
  readonly password!: string;
}

export class AccessTokenResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…' })
  readonly accessToken!: string;

  @ApiProperty({ example: 'Bearer', enum: ['Bearer'] })
  readonly tokenType!: 'Bearer';

  @ApiProperty({ example: 900, description: 'Segundos de vida del token.' })
  readonly expiresIn!: number;
}
