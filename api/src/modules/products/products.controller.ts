import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type Response } from 'express';
import { ErrorResponseDto } from '../../core/errors/error-response.dto';
import { ParseIdPipe } from '../../core/http/parse-id.pipe';
import { CurrentUser, Roles } from '../auth/decorators';
import { type SessionUser } from '../auth/domain/session-user';
import { ProductDto, ProductInputDto } from './dto/product.dto';
import { ProductsService } from './products.service';

const ADMIN_ONLY = {
  type: ErrorResponseDto,
  description: 'Solo el administrador puede modificar el catálogo.',
};
const NOT_FOUND = {
  type: ErrorResponseDto,
  description: 'El producto no existe o fue eliminado.',
};

@ApiTags('products')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ type: ErrorResponseDto })
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Productos vigentes, ordenados por descripción' })
  @ApiOkResponse({ type: [ProductDto] })
  list(): Promise<ProductDto[]> {
    return this.products.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de un producto' })
  @ApiOkResponse({ type: ProductDto })
  @ApiNotFoundResponse(NOT_FOUND)
  get(@Param('id', ParseIdPipe) id: number): Promise<ProductDto> {
    return this.products.get(id);
  }

  @Post()
  @Roles('admin')
  @ApiOperation({
    summary: 'Registrar un producto',
    description: 'La auditoría (quién y cuándo) la fija el servidor.',
  })
  @ApiCreatedResponse({ type: ProductDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse(ADMIN_ONLY)
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'Ya existe un producto vigente con ese código UPC.',
  })
  async create(
    @Body() body: ProductInputDto,
    @CurrentUser() user: SessionUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<ProductDto> {
    const product = await this.products.create(body, user.username);
    response.location(`/products/${product.id}`);
    return product;
  }

  @Put(':id')
  @Roles('admin')
  @ApiOperation({
    summary: 'Corregir un producto',
    description:
      'La fecha y el usuario de alta no cambian; la modificación la fija el servidor.',
  })
  @ApiOkResponse({ type: ProductDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto })
  @ApiForbiddenResponse(ADMIN_ONLY)
  @ApiNotFoundResponse(NOT_FOUND)
  @ApiConflictResponse({ type: ErrorResponseDto })
  update(
    @Param('id', ParseIdPipe) id: number,
    @Body() body: ProductInputDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDto> {
    return this.products.update(id, body, user.username);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Eliminar un producto',
    description:
      'Deja constancia de quién y cuándo lo eliminó; su código UPC se puede volver a registrar.',
  })
  @ApiNoContentResponse({ description: 'Producto eliminado.' })
  @ApiForbiddenResponse(ADMIN_ONLY)
  @ApiNotFoundResponse(NOT_FOUND)
  remove(
    @Param('id', ParseIdPipe) id: number,
    @CurrentUser() user: SessionUser,
  ): Promise<void> {
    return this.products.remove(id, user.username);
  }
}
