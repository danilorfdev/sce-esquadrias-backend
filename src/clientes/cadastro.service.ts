import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ILike, Repository } from 'typeorm';
import { Cliente } from './cliente.entity';
import { cnpjValido, cpfValido } from './documento';
import { CreateClienteDto } from './dto/create-cliente.dto';

export type Papel = 'cliente' | 'fornecedor';

const NOME_PAPEL: Record<Papel, string> = {
  cliente: 'Cliente',
  fornecedor: 'Fornecedor',
};

/**
 * Regras comuns a clientes e fornecedores. Os dois ficam na tabela `clientes`, separados pelas
 * marcacoes `cliente` e `fornecedor`: a mesma empresa pode ter os dois papeis com um cadastro so.
 * Cada servico so enxerga os registros do seu papel.
 */
export abstract class CadastroService<Dto extends CreateClienteDto> {
  protected constructor(
    protected readonly repositorio: Repository<Cliente>,
    private readonly papel: Papel,
  ) {}

  /** `busca` filtra por parte do nome, da razao social ou do documento. */
  listar(busca?: string): Promise<Cliente[]> {
    const doPapel = { [this.papel]: true };
    const termo = busca?.trim();
    if (!termo) {
      return this.repositorio.find({ where: doPapel, order: { nome: 'ASC' } });
    }
    const parte = ILike(`%${termo}%`);
    const documento = termo.toUpperCase().replace(/[^0-9A-Z]/g, '');
    return this.repositorio.find({
      where: [
        { ...doPapel, nome: parte },
        { ...doPapel, razaoSocial: parte },
        ...(documento
          ? [{ ...doPapel, documento: ILike(`%${documento}%`) }]
          : []),
      ],
      order: { nome: 'ASC' },
    });
  }

  async buscar(id: number): Promise<Cliente> {
    const cadastro = await this.repositorio.findOneBy({
      id,
      [this.papel]: true,
    });
    if (!cadastro) {
      throw new NotFoundException(
        `${NOME_PAPEL[this.papel]} ${id} não encontrado`,
      );
    }
    return cadastro;
  }

  /**
   * Documento que ja esta no outro papel nao vira cadastro novo: o existente ganha este papel e
   * recebe os campos preenchidos. O que veio vazio fica como estava.
   */
  async criar(dto: Dto): Promise<Cliente> {
    const novo = this.aplicar(
      this.repositorio.create({
        cliente: this.papel === 'cliente',
        fornecedor: this.papel === 'fornecedor',
      }),
      dto,
    );
    this.validarDocumento(novo);
    const existente = novo.documento
      ? await this.repositorio.findOneBy({ documento: novo.documento })
      : null;
    if (!existente) return this.repositorio.save(novo);

    if (existente[this.papel]) throw this.documentoRepetido(novo.documento!);
    const preenchidos = Object.fromEntries(
      Object.entries(dto).filter(([, v]) => v !== null && v !== undefined),
    ) as Partial<Dto>;
    this.aplicar(existente, preenchidos);
    existente[this.papel] = true;
    return this.repositorio.save(existente);
  }

  async atualizar(id: number, dto: Partial<Dto>): Promise<Cliente> {
    const atual = await this.buscar(id);
    const documentoAntes = atual.documento;
    // As regras valem para o cadastro ja com as alteracoes: trocar so "pessoa" tambem revalida o documento.
    const cadastro = this.aplicar(atual, dto);
    this.validarDocumento(cadastro);
    if (
      cadastro.documento &&
      cadastro.documento !== documentoAntes &&
      (await this.repositorio.existsBy({ documento: cadastro.documento }))
    ) {
      throw this.documentoRepetido(cadastro.documento);
    }
    return this.repositorio.save(cadastro);
  }

  /** Quem tambem tem o outro papel so perde este; o cadastro continua do outro lado. */
  async remover(id: number): Promise<void> {
    const cadastro = await this.buscar(id);
    if (cadastro.cliente && cadastro.fornecedor) {
      cadastro[this.papel] = false;
      await this.repositorio.save(cadastro);
    } else {
      await this.repositorio.remove(cadastro);
    }
  }

  /** So os campos enviados (o DTO traz os outros como undefined). */
  private aplicar(cadastro: Cliente, dto: Partial<Dto>): Cliente {
    const enviados = Object.entries(dto).filter(([, v]) => v !== undefined);
    return Object.assign(cadastro, Object.fromEntries(enviados));
  }

  private validarDocumento(cadastro: Cliente): void {
    if (!cadastro.documento) return;
    const juridica = cadastro.pessoa === 'J';
    if (!(juridica ? cnpjValido : cpfValido)(cadastro.documento)) {
      throw new BadRequestException(`${juridica ? 'CNPJ' : 'CPF'} inválido`);
    }
  }

  private documentoRepetido(documento: string): ConflictException {
    return new ConflictException(
      `Já existe um cadastro com o documento ${documento}`,
    );
  }
}
