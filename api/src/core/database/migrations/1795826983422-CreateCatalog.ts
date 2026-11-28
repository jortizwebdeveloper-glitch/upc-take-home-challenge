import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCatalog1795826983422 implements MigrationInterface {
  name = 'CreateCatalog1795826983422';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "categories" ("code" character varying(20) NOT NULL, CONSTRAINT "ck_categories_code_normalized" CHECK ("code" = upper(btrim("code")) AND "code" <> ''), CONSTRAINT "pk_categories" PRIMARY KEY ("code"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "subcategories" ("code" character varying(20) NOT NULL, "category_code" character varying(20) NOT NULL, CONSTRAINT "uq_subcategories_category_code" UNIQUE ("category_code", "code"), CONSTRAINT "ck_subcategories_code_normalized" CHECK ("code" = upper(btrim("code")) AND "code" <> ''), CONSTRAINT "pk_subcategories" PRIMARY KEY ("code"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "subcategories" ADD CONSTRAINT "fk_subcategories_category" FOREIGN KEY ("category_code") REFERENCES "categories"("code") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subcategories" DROP CONSTRAINT "fk_subcategories_category"`,
    );
    await queryRunner.query(`DROP TABLE "subcategories"`);
    await queryRunner.query(`DROP TABLE "categories"`);
  }
}
