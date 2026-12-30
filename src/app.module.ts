import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { ClientesModule } from './clientes/clientes.module';
import { databaseOptions } from './config/database.config';
import { CoresModule } from './cores/cores.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { EsquadriasModule } from './esquadrias/esquadrias.module';
import { FornecedoresModule } from './fornecedores/fornecedores.module';
import { MateriaisModule } from './materiais/materiais.module';
import { ObrasModule } from './obras/obras.module';
import { ParametrosModule } from './parametros/parametros.module';
import { SaudeController } from './saude/saude.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      // O ConfigModule ja carregou o .env em process.env neste ponto.
      useFactory: () => databaseOptions(),
    }),
    AuthModule,
    ClientesModule,
    FornecedoresModule,
    CoresModule,
    MateriaisModule,
    EsquadriasModule,
    ParametrosModule,
    ObrasModule,
    DashboardModule,
  ],
  controllers: [SaudeController],
})
export class AppModule {}
