import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'import_runs' })
@Check('ck_import_runs_file_sha256', `"file_sha256" ~ '^[0-9a-f]{64}$'`)
export class ImportRun {
  @PrimaryGeneratedColumn('identity', {
    name: 'id',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'pk_import_runs',
  })
  readonly id!: number;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  readonly startedAt!: Date;

  @Column({ name: 'file_sha256', type: 'char', length: 64 })
  fileSha256!: string;

  @Column({ name: 'summary', type: 'jsonb' })
  summary!: unknown;
}
