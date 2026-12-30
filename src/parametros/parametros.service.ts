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
    await this.repositorio.save(this.repositorio.create({ id: 1, ...PADRAO }));
    return this.repositorio.findOneByOrFail({ id: 1 });
  }

  async atualizar(dto: UpdateParametrosDto): Promise<Parametros> {
    const atual = await this.obter();
    await this.repositorio.save(this.repositorio.merge(atual, dto));
    // Relido do banco: o save devolve tambem a coluna da logo, que tem rota propria.
    return this.repositorio.findOneByOrFail({ id: 1 });
  }

  async logo(): Promise<string | null> {
    const linha = await this.repositorio.findOne({
      where: { id: 1 },
      select: { id: true, empresaLogo: true },
    });
    return linha?.empresaLogo ?? null;
  }

  async gravarLogo(empresaLogo: string | null): Promise<void> {
    await this.obter();
    await this.repositorio.update(1, { empresaLogo });
  }
}
