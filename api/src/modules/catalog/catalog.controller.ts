import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../../core/errors/error-response.dto';
import { CatalogService } from './catalog.service';
import { CategoryDto, SubcategoryDto } from './dto/catalog.dto';

@ApiTags('catalog')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@Controller('categories')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @ApiOperation({ summary: 'Categorías disponibles, ordenadas por código' })
  @ApiOkResponse({ type: [CategoryDto] })
  listCategories(): Promise<CategoryDto[]> {
    return this.catalog.listCategories();
  }

  @Get(':code/subcategories')
  @ApiOperation({
    summary: 'Subcategorías de una categoría, ordenadas por código',
  })
  @ApiParam({ name: 'code', example: 'BEB' })
  @ApiOkResponse({ type: [SubcategoryDto] })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'La categoría no existe.',
  })
  listSubcategories(@Param('code') code: string): Promise<SubcategoryDto[]> {
    return this.catalog.listSubcategories(code);
  }
}
