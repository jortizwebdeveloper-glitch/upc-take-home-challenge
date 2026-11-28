import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppException } from '../errors/app.exception';

const POSITIVE_INTEGER = /^[1-9]\d{0,9}$/;
const MAX_INTEGER_ID = 2_147_483_647;

@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = POSITIVE_INTEGER.test(value) ? Number(value) : NaN;
    if (!Number.isInteger(id) || id > MAX_INTEGER_ID) {
      throw new AppException('SOLICITUD_INVALIDA');
    }
    return id;
  }
}
