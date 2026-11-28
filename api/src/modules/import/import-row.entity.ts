import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Product } from '../products/product.entity';
import { type RowResult } from './domain/import-runs.repository';
import { ImportRun } from './import-run.entity';

@Entity({ name: 'import_rows' })
@Check(
  'ck_import_rows_result',
  `"result" IN ('cargada', 'omitida', 'rechazada')`,
)
@Check('ck_import_rows_line', `"line" >= 2`)
@Check(
  'ck_import_rows_product',
  `("result" = 'cargada') = ("product_id" IS NOT NULL)`,
)
@Index('ix_import_rows_product_id', ['productId'])
export class ImportRowRecord {
  @PrimaryColumn({
    name: 'run_id',
    type: 'integer',
    primaryKeyConstraintName: 'pk_import_rows',
  })
  runId!: number;

  @PrimaryColumn({
    name: 'line',
    type: 'integer',
    primaryKeyConstraintName: 'pk_import_rows',
  })
  line!: number;

  @ManyToOne(() => ImportRun, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'run_id',
    foreignKeyConstraintName: 'fk_import_rows_run',
  })
  run?: ImportRun;

  @Column({ name: 'raw', type: 'text' })
  raw!: string;

  @Column({ name: 'result', type: 'varchar', length: 10 })
  result!: RowResult;

  @Column({ name: 'issues', type: 'jsonb' })
  issues!: unknown;

  @Column({ name: 'product_id', type: 'integer', nullable: true })
  productId!: number | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'fk_import_rows_product',
  })
  product?: Product;
}
