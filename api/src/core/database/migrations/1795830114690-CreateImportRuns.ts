import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateImportRuns1795830114690 implements MigrationInterface {
  name = 'CreateImportRuns1795830114690';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "import_runs" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "file_sha256" character(64) NOT NULL, "summary" jsonb NOT NULL, CONSTRAINT "ck_import_runs_file_sha256" CHECK ("file_sha256" ~ '^[0-9a-f]{64}$'), CONSTRAINT "pk_import_runs" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "import_rows" ("run_id" integer NOT NULL, "line" integer NOT NULL, "raw" text NOT NULL, "result" character varying(10) NOT NULL, "issues" jsonb NOT NULL, "product_id" integer, CONSTRAINT "ck_import_rows_product" CHECK (("result" = 'cargada') = ("product_id" IS NOT NULL)), CONSTRAINT "ck_import_rows_line" CHECK ("line" >= 2), CONSTRAINT "ck_import_rows_result" CHECK ("result" IN ('cargada', 'omitida', 'rechazada')), CONSTRAINT "pk_import_rows" PRIMARY KEY ("run_id", "line"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "ix_import_rows_product_id" ON "import_rows"  ("product_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "import_rows" ADD CONSTRAINT "fk_import_rows_run" FOREIGN KEY ("run_id") REFERENCES "import_runs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "import_rows" ADD CONSTRAINT "fk_import_rows_product" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "import_rows" DROP CONSTRAINT "fk_import_rows_product"`,
    );
    await queryRunner.query(
      `ALTER TABLE "import_rows" DROP CONSTRAINT "fk_import_rows_run"`,
    );
    await queryRunner.query(`DROP INDEX "public"."ix_import_rows_product_id"`);
    await queryRunner.query(`DROP TABLE "import_rows"`);
    await queryRunner.query(`DROP TABLE "import_runs"`);
  }
}
