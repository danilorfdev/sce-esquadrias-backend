import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CalculoService } from '../calculo/calculo.service';
import { Cliente } from '../clientes/cliente.entity';
import { Cor } from '../cores/cor.entity';
import { Esquadria } from '../esquadrias/esquadria.entity';
import { Material } from '../materiais/material.entity';
import { ParametrosModule } from '../parametros/parametros.module';
import { EsquadriaComponente } from '../esquadrias/esquadria-componente.entity';
import { EsquadriasModule } from '../esquadrias/esquadrias.module';
import { ObraCor } from './obra-cor.entity';
import { ObraItemComponente } from './obra-item-componente.entity';
import { ObraItem } from './obra-item.entity';
import { Obra } from './obra.entity';
import { ObrasController } from './obras.controller';
import { ObrasService } from './obras.service';
import { SituacaoService } from './situacao.service';

@Module({
  imports: [
    EsquadriasModule,
    TypeOrmModule.forFeature([
      Obra,
      ObraItem,
      ObraCor,
      ObraItemComponente,
      EsquadriaComponente,
      Esquadria,
      Material,
      Cor,
      Cliente,
    ]),
    ParametrosModule,
  ],
  controllers: [ObrasController],
  providers: [ObrasService, CalculoService, SituacaoService],
})
export class ObrasModule {}
