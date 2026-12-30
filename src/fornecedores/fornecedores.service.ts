import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CadastroService } from '../clientes/cadastro.service';
import { Cliente } from '../clientes/cliente.entity';
import { MaterialFornecedor } from '../materiais/material-fornecedor.entity';
import { CreateFornecedorDto } from './dto/create-fornecedor.dto';

@Injectable()
export class FornecedoresService extends CadastroService<CreateFornecedorDto> {
  constructor(
    @InjectRepository(Cliente) repositorio: Repository<Cliente>,
    @InjectRepository(MaterialFornecedor)
    private readonly materiais: Repository<MaterialFornecedor>,
  ) {
    super(repositorio, 'fornecedor');
  }

  override async remover(id: number): Promise<void> {
    const emUso = await this.materiais.countBy({ fornecedorId: id });
    if (emUso) {
      throw new ConflictException(
        `Exclusão não permitida. Este fornecedor está em ${emUso} ${emUso > 1 ? 'materiais' : 'material'}.`,
      );
    }
    await super.remover(id);
  }
}
