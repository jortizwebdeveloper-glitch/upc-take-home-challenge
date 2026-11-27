import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  type INestApplication,
  Logger,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsNotEmpty, IsString } from 'class-validator';
import request from 'supertest';
import { type App } from 'supertest/types';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { AppException } from './app.exception';
import { ERROR_CATALOG } from './error-catalog';
import { createValidationPipe } from './validation';

class CreateItemDto {
  @IsString({ message: 'El nombre debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  readonly name!: string;
}

@Controller('test')
class TestController {
  @Get('app-exception')
  appException(): never {
    throw new AppException('NO_ENCONTRADO');
  }

  @Get('forbidden')
  forbidden(): never {
    throw new ForbiddenException('internal detail');
  }

  @Get('conflict')
  conflict(): never {
    throw new ConflictException('internal detail');
  }

  @Get('crash')
  crash(): never {
    throw new Error('connection failed for password=secret');
  }

  @Post('items')
  create(@Body() dto: CreateItemDto): CreateItemDto {
    return dto;
  }
}

describe('AllExceptionsFilter', () => {
  let app: INestApplication<App>;
  let logError: jest.SpyInstance;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestController],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(createValidationPipe());
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  beforeEach(() => {
    logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    logError.mockRestore();
  });

  afterAll(async () => {
    await app.close();
  });

  it('renders an AppException with its catalog status and message', async () => {
    const response = await request(app.getHttpServer())
      .get('/test/app-exception')
      .expect(404);

    expect(response.body).toEqual({
      statusCode: 404,
      code: 'NO_ENCONTRADO',
      message: ERROR_CATALOG.NO_ENCONTRADO.message,
    });
  });

  it('maps a framework exception by status and hides its detail', async () => {
    const response = await request(app.getHttpServer())
      .get('/test/forbidden')
      .expect(403);

    expect(response.body).toEqual({
      statusCode: 403,
      code: 'SIN_PERMISO',
      message: ERROR_CATALOG.SIN_PERMISO.message,
    });
  });

  it('keeps the status of an unmapped client error', async () => {
    const response = await request(app.getHttpServer())
      .get('/test/conflict')
      .expect(409);

    expect(response.body).toMatchObject({
      statusCode: 409,
      code: 'SOLICITUD_INVALIDA',
    });
  });

  it('answers an unknown route with NO_ENCONTRADO', async () => {
    const response = await request(app.getHttpServer())
      .get('/missing')
      .expect(404);

    expect(response.body).toMatchObject({ code: 'NO_ENCONTRADO' });
  });

  it('answers a malformed JSON body with SOLICITUD_INVALIDA', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/items')
      .set('Content-Type', 'application/json')
      .send('{"name":')
      .expect(400);

    expect(response.body).toMatchObject({ code: 'SOLICITUD_INVALIDA' });
  });

  it('lists every field error without echoing the received value', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/items')
      .send({ name: 42 })
      .expect(400);

    expect(response.body).toEqual({
      statusCode: 400,
      code: 'VALIDACION',
      message: ERROR_CATALOG.VALIDACION.message,
      errors: [
        {
          field: 'name',
          code: 'TIPO_INVALIDO',
          message: 'El nombre debe ser texto.',
        },
      ],
    });
  });

  it('strips properties that are not declared in the DTO', async () => {
    const response = await request(app.getHttpServer())
      .post('/test/items')
      .send({ name: 'Leche', role: 'admin' })
      .expect(201);

    expect(response.body).toEqual({ name: 'Leche' });
  });

  it('answers an unexpected error with a reference and logs the stack under it', async () => {
    const response = await request(app.getHttpServer())
      .get('/test/crash')
      .expect(500);

    const body = response.body as { reference: string };
    expect(response.body).toEqual({
      statusCode: 500,
      code: 'ERROR_INTERNO',
      message: ERROR_CATALOG.ERROR_INTERNO.message,
      reference: expect.stringMatching(/^ERR-[0-9A-F]{6}$/) as unknown,
    });
    expect(JSON.stringify(response.body)).not.toContain('secret');
    expect(logError).toHaveBeenCalledWith(
      `${body.reference} GET /test/crash`,
      expect.stringContaining('connection failed'),
    );
  });

  it('does not log client errors as failures', async () => {
    await request(app.getHttpServer()).get('/test/forbidden').expect(403);

    expect(logError).not.toHaveBeenCalled();
  });
});
