import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateParametrosDto } from './dto/update-parametros.dto';
import { Parametros } from './parametros.entity';

/** Padroes iguais aos do SCE antigo quando o banco ainda nao tem parametros. */
const PADRAO: Partial<Parametros> = {
  descontoSerra4545: 5,
  descontoSerra4590: 5,
  descontoSerra9090: 5,
  descontoSerraOutros: 5,
  acrescimoPeso: 2.5,
  maoObraPor: 'K',
  maoObraSobre: 'L',
};

@Injectable()
export class ParametrosService {
  constructor(
    @InjectRepository(Parametros)
    private readonly repositorio: Repository<Parametros>,
  ) {}

  /** Sempre devolve a linha unica; cria com os padroes na primeira vez. */
  async obter(): Promise<Parametros> {
    const atual = await this.repositorio.findOneBy({ id: 1 });
    if (atual) return atual;
    return this.repositorio.save(this.repositorio.create({ id: 1, ...PADRAO }));
  }

  async atualizar(dto: UpdateParametrosDto): Promise<Parametros> {
    const atual = await this.obter();
    return this.repositorio.save(this.repositorio.merge(atual, dto));
  }
}
