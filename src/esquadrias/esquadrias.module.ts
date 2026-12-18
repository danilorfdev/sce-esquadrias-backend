import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Material } from '../materiais/material.entity';
import { EsquadriaComponente } from './esquadria-componente.entity';
import { Esquadria } from './esquadria.entity';
import { EsquadriasController } from './esquadrias.controller';
import { EsquadriasService } from './esquadrias.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Esquadria, EsquadriaComponente, Material]),
  ],
  controllers: [EsquadriasController],
  providers: [EsquadriasService],
  exports: [EsquadriasService],
})
export class EsquadriasModule {}
