import { ApiProperty } from '@nestjs/swagger';

export class CategoryDto {
  @ApiProperty({ example: 'BEB' })
  readonly code!: string;
}

export class SubcategoryDto {
  @ApiProperty({ example: 'BEB-ENE' })
  readonly code!: string;

  @ApiProperty({ example: 'BEB' })
  readonly categoryCode!: string;
}
