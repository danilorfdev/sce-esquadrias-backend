import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cliente } from '../clientes/cliente.entity';
import { MaterialAcessorio } from './material-acessorio.entity';
import { MaterialChapa } from './material-chapa.entity';
import { MaterialEquivalencia } from './material-equivalencia.entity';
import { MaterialFornecedor } from './material-fornecedor.entity';
import { MaterialPerfil } from './material-perfil.entity';
import { Material } from './material.entity';
import { MateriaisController } from './materiais.controller';
import { MateriaisService } from './materiais.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Material,
      MaterialPerfil,
      MaterialAcessorio,
      MaterialChapa,
      MaterialFornecedor,
      MaterialEquivalencia,
      Cliente,
    ]),
  ],
  controllers: [MateriaisController],
  providers: [MateriaisService],
})
export class MateriaisModule {}
