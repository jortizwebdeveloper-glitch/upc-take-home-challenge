import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProducts1795827758241 implements MigrationInterface {
  name = 'CreateProducts1795827758241';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "products" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "upc_code" character(12) NOT NULL, "upc_description" character varying(255) NOT NULL, "category_code" character varying(20) NOT NULL, "subcategory_code" character varying(20) NOT NULL, "date_added" TIMESTAMP WITH TIME ZONE NOT NULL, "added_by" character varying(254) NOT NULL, "updated_date" TIMESTAMP WITH TIME ZONE NOT NULL, "modified_by" character varying(254) NOT NULL, "deleted_at" TIMESTAMP WITH TIME ZONE, "deleted_by" character varying(254), "source_id" integer, CONSTRAINT "ck_products_deleted_pair" CHECK (("deleted_at" IS NULL) = ("deleted_by" IS NULL)), CONSTRAINT "ck_products_dates" CHECK ("updated_date" >= "date_added"), CONSTRAINT "ck_products_description_not_blank" CHECK (btrim("upc_description") <> ''), CONSTRAINT "ck_products_upc_code" CHECK ("upc_code" ~ '^[0-9]{12}$'), CONSTRAINT "pk_products" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_products_upc_code_active" ON "products"  ("upc_code") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "fk_products_subcategory" FOREIGN KEY ("subcategory_code", "category_code") REFERENCES "subcategories"("code","category_code") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" DROP CONSTRAINT "fk_products_subcategory"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_products_upc_code_active"`,
    );
    await queryRunner.query(`DROP TABLE "products"`);
  }
}
