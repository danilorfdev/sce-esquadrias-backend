import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Cliente } from './cliente.entity';
import { cnpjValido, cpfValido } from './documento';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';

@Injectable()
export class ClientesService {
  constructor(
    @InjectRepository(Cliente)
    private readonly repositorio: Repository<Cliente>,
  ) {}

  /** `busca` filtra por parte do nome, da razao social ou do documento. */
  listar(busca?: string): Promise<Cliente[]> {
    const termo = busca?.trim();
    if (!termo) return this.repositorio.find({ order: { nome: 'ASC' } });

    const parte = ILike(`%${termo}%`);
    const documento = termo.toUpperCase().replace(/[^0-9A-Z]/g, '');
    return this.repositorio.find({
      where: [
        { nome: parte },
        { razaoSocial: parte },
        ...(documento ? [{ documento: ILike(`%${documento}%`) }] : []),
      ],
      order: { nome: 'ASC' },
    });
  }

  async buscar(id: number): Promise<Cliente> {
    const cliente = await this.repositorio.findOneBy({ id });
    if (!cliente) throw new NotFoundException(`Cliente ${id} não encontrado`);
    return cliente;
  }

  async criar(dto: CreateClienteDto): Promise<Cliente> {
    // O DTO traz os campos nao enviados como undefined, entao os padroes entram depois dele.
    const cliente = this.repositorio.create({
      ...dto,
      fornecedor: dto.fornecedor ?? false,
      cliente: dto.cliente ?? true,
    });
    this.validar(cliente);
    if (cliente.documento) await this.exigirDocumentoLivre(cliente.documento);
    return this.repositorio.save(cliente);
  }

  async atualizar(id: number, dto: UpdateClienteDto): Promise<Cliente> {
    const atual = await this.buscar(id);
    const documentoAntes = atual.documento;
    // As regras valem para o cadastro ja com as alteracoes: trocar so "pessoa" tambem revalida o documento.
    const cliente = this.repositorio.merge(atual, dto);
    this.validar(cliente);
    if (cliente.documento && cliente.documento !== documentoAntes) {
      await this.exigirDocumentoLivre(cliente.documento);
    }
    return this.repositorio.save(cliente);
  }

  async remover(id: number): Promise<void> {
    await this.repositorio.remove(await this.buscar(id));
  }

  private validar(cliente: Cliente): void {
    if (!cliente.fornecedor && !cliente.cliente) {
      throw new BadRequestException(
        'Marque fornecedor, cliente ou os dois na classificação',
      );
    }
    if (!cliente.documento) return;
    const juridica = cliente.pessoa === 'J';
    if (!(juridica ? cnpjValido : cpfValido)(cliente.documento)) {
      throw new BadRequestException(`${juridica ? 'CNPJ' : 'CPF'} inválido`);
    }
  }

  private async exigirDocumentoLivre(documento: string): Promise<void> {
    if (await this.repositorio.existsBy({ documento })) {
      throw new ConflictException(
        `Já existe um cadastro com o documento ${documento}`,
      );
    }
  }
}
