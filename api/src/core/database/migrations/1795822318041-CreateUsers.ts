import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1795822318041 implements MigrationInterface {
  name = 'CreateUsers1795822318041';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "username" character varying(254) NOT NULL, "password_hash" character varying(60) NOT NULL, "role" character varying(16) NOT NULL, CONSTRAINT "uq_users_username" UNIQUE ("username"), CONSTRAINT "ck_users_role" CHECK ("role" IN ('admin', 'manager')), CONSTRAINT "ck_users_username_normalized" CHECK ("username" = lower(btrim("username")) AND "username" <> ''), CONSTRAINT "pk_users" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
