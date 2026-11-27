import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ERROR_CATALOG, type ErrorCode } from './error-catalog';

export class FieldErrorDto {
  @ApiProperty({ example: 'upcCode' })
  readonly field!: string;

  @ApiProperty({ example: 'UPC_DIGITO_VERIFICADOR' })
  readonly code!: string;

  @ApiProperty({ example: 'El dígito verificador no corresponde.' })
  readonly message!: string;
}

export class ErrorResponseDto {
  @ApiProperty({ example: 400 })
  readonly statusCode!: number;

  @ApiProperty({ enum: Object.keys(ERROR_CATALOG), example: 'VALIDACION' })
  readonly code!: ErrorCode;

  @ApiProperty({ example: ERROR_CATALOG.VALIDACION.message })
  readonly message!: string;

  @ApiPropertyOptional({
    type: [FieldErrorDto],
    description: 'Solo en errores de validación: un elemento por campo.',
  })
  readonly errors?: FieldErrorDto[];

  @ApiPropertyOptional({
    example: 'ERR-8F3A2C',
    description:
      'Solo en errores inesperados (500): el código con el que soporte encuentra el detalle en el registro.',
  })
  readonly reference?: string;
}
