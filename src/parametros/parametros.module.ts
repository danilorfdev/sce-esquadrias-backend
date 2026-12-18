import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ParametrosController } from './parametros.controller';
import { Parametros } from './parametros.entity';
import { ParametrosService } from './parametros.service';

@Module({
  imports: [TypeOrmModule.forFeature([Parametros])],
  controllers: [ParametrosController],
  providers: [ParametrosService],
  exports: [ParametrosService],
})
export class ParametrosModule {}
