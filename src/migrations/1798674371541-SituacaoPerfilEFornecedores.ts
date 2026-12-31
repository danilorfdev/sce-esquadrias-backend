import { MigrationInterface, QueryRunner } from "typeorm";

export class SituacaoPerfilEFornecedores1798674371541 implements MigrationInterface {
    name = 'SituacaoPerfilEFornecedores1798674371541'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "clientes" ADD "fornece" text`);
        await queryRunner.query(`ALTER TABLE "clientes" ADD "contato" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "clientes" ADD "pagamento" character varying(60)`);
        await queryRunner.query(`ALTER TABLE "clientes" ADD "prazoEntregaDias" integer`);
        await queryRunner.query(`ALTER TABLE "obras" ADD "situacao" character varying(12) NOT NULL DEFAULT 'elaboracao'`);
        await queryRunner.query(`ALTER TABLE "obras" ADD "valorEnviado" numeric(14,2)`);
        await queryRunner.query(`ALTER TABLE "obras" ADD "enviadoEm" date`);
        await queryRunner.query(`ALTER TABLE "obras" ADD "respondidoEm" date`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaRazaoSocial" character varying(160)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaInscricaoEstadual" character varying(30)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaSite" character varying(120)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaCep" character varying(9)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaRua" character varying(160)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaNumero" character varying(10)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaComplemento" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaBairro" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaCidade" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaUf" character varying(2)`);
        await queryRunner.query(`ALTER TABLE "parametros" ADD "empresaLogo" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaLogo"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaUf"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaCidade"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaBairro"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaComplemento"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaNumero"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaRua"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaCep"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaSite"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaInscricaoEstadual"`);
        await queryRunner.query(`ALTER TABLE "parametros" DROP COLUMN "empresaRazaoSocial"`);
        await queryRunner.query(`ALTER TABLE "obras" DROP COLUMN "respondidoEm"`);
        await queryRunner.query(`ALTER TABLE "obras" DROP COLUMN "enviadoEm"`);
        await queryRunner.query(`ALTER TABLE "obras" DROP COLUMN "valorEnviado"`);
        await queryRunner.query(`ALTER TABLE "obras" DROP COLUMN "situacao"`);
        await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "prazoEntregaDias"`);
        await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "pagamento"`);
        await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "contato"`);
        await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "fornece"`);
    }

}
