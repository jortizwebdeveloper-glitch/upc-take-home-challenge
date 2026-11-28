import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ProductInputDto {
  @ApiProperty({
    example: '036000291452',
    description: 'Código UPC-A de 12 dígitos, como texto.',
  })
  @IsString({ message: 'El código UPC debe ser texto.' })
  @IsNotEmpty({ message: 'El código UPC es obligatorio.' })
  readonly upcCode!: string;

  @ApiProperty({ example: 'Leche Entera 1L' })
  @IsString({ message: 'La descripción debe ser texto.' })
  @IsNotEmpty({ message: 'La descripción es obligatoria.' })
  @MaxLength(255, {
    message: 'La descripción no puede tener más de 255 caracteres.',
  })
  readonly upcDescription!: string;

  @ApiProperty({ example: 'LAC' })
  @IsString({ message: 'La categoría debe ser texto.' })
  @IsNotEmpty({ message: 'La categoría es obligatoria.' })
  @MaxLength(20, {
    message: 'La categoría no puede tener más de 20 caracteres.',
  })
  readonly categoryCode!: string;

  @ApiProperty({ example: 'LAC-LEC' })
  @IsString({ message: 'La subcategoría debe ser texto.' })
  @IsNotEmpty({ message: 'La subcategoría es obligatoria.' })
  @MaxLength(20, {
    message: 'La subcategoría no puede tener más de 20 caracteres.',
  })
  readonly subcategoryCode!: string;
}

export class ProductDto {
  @ApiProperty({ example: 1 })
  readonly id!: number;

  @ApiProperty({ example: '036000291452' })
  readonly upcCode!: string;

  @ApiProperty({ example: 'Leche Entera 1L' })
  readonly upcDescription!: string;

  @ApiProperty({ example: 'LAC' })
  readonly categoryCode!: string;

  @ApiProperty({ example: 'LAC-LEC' })
  readonly subcategoryCode!: string;

  @ApiProperty({ example: '2026-11-27T21:38:40Z', format: 'date-time' })
  readonly dateAdded!: string;

  @ApiProperty({ example: 'admin@prueba.local' })
  readonly addedBy!: string;

  @ApiProperty({ example: '2026-11-27T21:38:40Z', format: 'date-time' })
  readonly updatedDate!: string;

  @ApiProperty({ example: 'admin@prueba.local' })
  readonly modifiedBy!: string;
}
