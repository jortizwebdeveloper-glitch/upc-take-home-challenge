import { plainToInstance, Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

const ORIGIN_PATTERN = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i;

const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : value;

const BOOLEANS: Readonly<Record<string, boolean>> = {
  true: true,
  false: false,
};

const toBoolean = ({
  obj,
  key,
}: {
  obj: Record<string, unknown>;
  key: string;
}): unknown => {
  const raw = obj[key];
  return typeof raw === 'string' ? (BOOLEANS[raw.trim()] ?? null) : raw;
};

export class EnvironmentVariables {
  @IsInt()
  @Min(1)
  @Max(65535)
  readonly API_PORT!: number;

  @Transform(toList)
  @IsArray()
  @ArrayNotEmpty()
  @Matches(ORIGIN_PATTERN, { each: true })
  readonly CORS_ORIGINS!: string[];

  @IsUrl({
    protocols: ['postgres', 'postgresql'],
    require_protocol: true,
    require_tld: false,
  })
  readonly DATABASE_URL!: string;

  @IsString()
  @MinLength(32)
  readonly JWT_SECRET!: string;

  @IsInt()
  @Min(60)
  @Max(3600)
  readonly JWT_ACCESS_TTL_SECONDS!: number;

  @IsInt()
  @Min(1)
  readonly AUTH_THROTTLE_LIMIT!: number;

  @IsInt()
  @Min(1)
  readonly AUTH_THROTTLE_TTL_SECONDS!: number;

  @IsInt()
  @Min(1)
  @Max(30)
  readonly REFRESH_TOKEN_TTL_DAYS!: number;

  @Transform(toBoolean)
  @IsBoolean()
  readonly COOKIE_SECURE!: boolean;

  @IsEmail()
  readonly INITIAL_ADMIN_USERNAME!: string;

  @IsString()
  @MinLength(8)
  readonly INITIAL_ADMIN_PASSWORD!: string;

  @IsEmail()
  readonly INITIAL_MANAGER_USERNAME!: string;

  @IsString()
  @MinLength(8)
  readonly INITIAL_MANAGER_PASSWORD!: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(env, { whitelist: true });

  if (errors.length > 0) {
    const details = errors
      .flatMap((error) => Object.values(error.constraints ?? {}))
      .map((message) => `  - ${message}`)
      .join('\n');
    throw new Error(`Configuración inválida en el .env:\n${details}`);
  }

  return env;
}
