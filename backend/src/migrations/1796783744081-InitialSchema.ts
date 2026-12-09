import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796783744081 implements MigrationInterface {
  name = 'InitialSchema1796783744081';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."ticket_status_enum" AS ENUM('OPEN', 'IN_PROGRESS', 'CLOSED', 'REOPENED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ticket_priority_enum" AS ENUM('LOW', 'MEDIUM', 'HIGH')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ticket" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "description" text NOT NULL, "status" "public"."ticket_status_enum" NOT NULL DEFAULT 'OPEN', "priority" "public"."ticket_priority_enum" NOT NULL DEFAULT 'MEDIUM', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "createdById" integer, "assignedToId" integer, CONSTRAINT "PK_d9a0835407701eb86f874474b7c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."user_role_enum" AS ENUM('ADMIN', 'AGENT', 'CLIENT')`,
    );
    await queryRunner.query(
      `CREATE TABLE "user" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, "email" character varying NOT NULL, "password" character varying NOT NULL, "role" "public"."user_role_enum" NOT NULL DEFAULT 'CLIENT', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_e12875dfb3b1d92d7d7c5377e22" UNIQUE ("email"), CONSTRAINT "PK_cace4a159ff9f2512dd42373760" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ticket_comment" ("id" SERIAL NOT NULL, "content" text NOT NULL, "isInternal" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "authorId" integer, "ticketId" integer, CONSTRAINT "PK_375385ad29b177463987f0a14a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "ticket_history" ("id" SERIAL NOT NULL, "field" character varying NOT NULL, "oldValue" character varying, "newValue" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "changedById" integer, "ticketId" integer, CONSTRAINT "PK_6d0f4bc32cc3581d6a016bca30a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket" ADD CONSTRAINT "FK_cdd21a6b9c9d8ccb0de1c695e7e" FOREIGN KEY ("createdById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket" ADD CONSTRAINT "FK_fc73d71fe3965e8bf6ff9560c10" FOREIGN KEY ("assignedToId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_comment" ADD CONSTRAINT "FK_271762ab2715c1ca280145308fd" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_comment" ADD CONSTRAINT "FK_653665e6f8dd8c3d0d0f3a07598" FOREIGN KEY ("ticketId") REFERENCES "ticket"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_history" ADD CONSTRAINT "FK_392d4316da8dc2e1bb3b72cc850" FOREIGN KEY ("changedById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_history" ADD CONSTRAINT "FK_2bde375c7f9f2ffd77381df611b" FOREIGN KEY ("ticketId") REFERENCES "ticket"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "ticket_history" DROP CONSTRAINT "FK_2bde375c7f9f2ffd77381df611b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_history" DROP CONSTRAINT "FK_392d4316da8dc2e1bb3b72cc850"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_comment" DROP CONSTRAINT "FK_653665e6f8dd8c3d0d0f3a07598"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket_comment" DROP CONSTRAINT "FK_271762ab2715c1ca280145308fd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket" DROP CONSTRAINT "FK_fc73d71fe3965e8bf6ff9560c10"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ticket" DROP CONSTRAINT "FK_cdd21a6b9c9d8ccb0de1c695e7e"`,
    );
    await queryRunner.query(`DROP TABLE "ticket_history"`);
    await queryRunner.query(`DROP TABLE "ticket_comment"`);
    await queryRunner.query(`DROP TABLE "user"`);
    await queryRunner.query(`DROP TYPE "public"."user_role_enum"`);
    await queryRunner.query(`DROP TABLE "ticket"`);
    await queryRunner.query(`DROP TYPE "public"."ticket_priority_enum"`);
    await queryRunner.query(`DROP TYPE "public"."ticket_status_enum"`);
  }
}
