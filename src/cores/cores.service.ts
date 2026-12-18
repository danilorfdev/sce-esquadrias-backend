import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cor } from './cor.entity';
import { CreateCorDto } from './dto/create-cor.dto';
import { UpdateCorDto } from './dto/update-cor.dto';

@Injectable()
export class CoresService {
  constructor(
    @InjectRepository(Cor) private readonly repositorio: Repository<Cor>,
  ) {}

  listar(): Promise<Cor[]> {
    return this.repositorio.find({ order: { descricao: 'ASC' } });
  }

  async buscar(id: number): Promise<Cor> {
    const cor = await this.repositorio.findOneBy({ id });
    if (!cor) throw new NotFoundException(`Cor ${id} não encontrada`);
    return cor;
  }

  async criar(dto: CreateCorDto): Promise<Cor> {
    await this.exigirCodigoLivre(dto.codigo);
    return this.repositorio.save(this.repositorio.create(dto));
  }

  async atualizar(id: number, dto: UpdateCorDto): Promise<Cor> {
    const cor = await this.buscar(id);
    if (dto.codigo !== undefined && dto.codigo !== cor.codigo) {
      await this.exigirCodigoLivre(dto.codigo);
    }
    return this.repositorio.save(this.repositorio.merge(cor, dto));
  }

  async remover(id: number): Promise<void> {
    await this.repositorio.remove(await this.buscar(id));
  }

  private async exigirCodigoLivre(codigo: string): Promise<void> {
    if (await this.repositorio.existsBy({ codigo })) {
      throw new ConflictException(`Já existe uma cor com o código ${codigo}`);
    }
  }
}
