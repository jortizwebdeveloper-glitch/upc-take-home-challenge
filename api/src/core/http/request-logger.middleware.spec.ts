import {
  Body,
  Controller,
  Get,
  type INestApplication,
  Logger,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { type App } from 'supertest/types';
import { requestLogger } from './request-logger.middleware';

@Controller('test')
class TestController {
  @Get('ok')
  ok(): { ok: true } {
    return { ok: true };
  }

  @Post('login')
  login(@Body() body: unknown): unknown {
    return body;
  }

  @Get('crash')
  crash(): never {
    throw new Error('boom');
  }

  @Get('quiet')
  quiet(@Query('fail') fail?: string): { ok: true } {
    if (fail) {
      throw new ServiceUnavailableException();
    }
    return { ok: true };
  }
}

describe('requestLogger', () => {
  let app: INestApplication<App>;
  const logger = new Logger('HTTP');
  const log = jest.spyOn(logger, 'log').mockImplementation(() => undefined);
  const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  const error = jest.spyOn(logger, 'error').mockImplementation(() => undefined);

  const allLines = (): string =>
    JSON.stringify([log.mock.calls, warn.mock.calls, error.mock.calls]);

  const settle = (): Promise<void> =>
    new Promise((resolve) => setImmediate(resolve));

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestController],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.use(requestLogger({ logger, quietPaths: ['/test/quiet'] }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('logs method, path, status and duration without the query string', async () => {
    await request(app.getHttpServer())
      .get('/test/ok?username=admin&password=secret')
      .expect(200);
    await settle();

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^GET \/test\/ok 200 \d+ms$/),
    );
    expect(allLines()).not.toContain('secret');
  });

  it('never logs the request body', async () => {
    await request(app.getHttpServer())
      .post('/test/login')
      .send({ username: 'admin', password: 'secret' })
      .expect(201);
    await settle();

    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(/^POST \/test\/login 201 \d+ms$/),
    );
    expect(allLines()).not.toContain('secret');
  });

  it('logs client errors as warnings', async () => {
    await request(app.getHttpServer()).get('/missing').expect(404);
    await settle();

    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/^GET \/missing 404 \d+ms$/),
    );
  });

  it('logs server errors as errors', async () => {
    await request(app.getHttpServer()).get('/test/crash').expect(500);
    await settle();

    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(/^GET \/test\/crash 500 \d+ms$/),
    );
  });

  it('skips successful requests to a quiet path', async () => {
    await request(app.getHttpServer()).get('/test/quiet').expect(200);
    await settle();

    expect(log).not.toHaveBeenCalled();
  });

  it('still logs failures on a quiet path', async () => {
    await request(app.getHttpServer()).get('/test/quiet?fail=1').expect(503);
    await settle();

    expect(error).toHaveBeenCalledWith(
      expect.stringMatching(/^GET \/test\/quiet 503 \d+ms$/),
    );
  });
});
