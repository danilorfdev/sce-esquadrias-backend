import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CalculoService } from '../calculo/calculo.service';
import { SituacaoDto } from './dto/situacao.dto';
import { Obra } from './obra.entity';
import { hojeNoBrasil } from './situacao';

export type SituacaoObra = Pick<
  Obra,
  'situacao' | 'valorEnviado' | 'enviadoEm' | 'respondidoEm'
>;

@Injectable()
export class SituacaoService {
  constructor(
    @InjectRepository(Obra) private readonly obras: Repository<Obra>,
    private readonly calculo: CalculoService,
  ) {}

  /**
   * Muda a situacao do orcamento. No envio o valor de venda fica gravado: mudanca posterior de
   * preco ou de material nao altera o que o cliente recebeu. Enviar de novo grava o valor atual.
   */
  async mudar(id: number, dto: SituacaoDto): Promise<SituacaoObra> {
    const obra = await this.obras.findOneBy({ id });
    if (!obra) throw new NotFoundException(`Obra ${id} não encontrada`);
    const hoje = hojeNoBrasil();
    const dia = dto.data ?? hoje;
    if (dia !== new Date(`${dia}T00:00:00Z`).toJSON()?.slice(0, 10))
      throw new BadRequestException('Data inválida');
    if (dia > hoje)
      throw new BadRequestException('A data não pode ser depois de hoje');

    const nova = await this.montar(obra, dto.situacao, dia);
    await this.obras.update(id, nova);
    return nova;
  }

  private async montar(
    obra: Obra,
    situacao: Obra['situacao'],
    dia: string,
  ): Promise<SituacaoObra> {
    if (situacao === 'elaboracao') {
      return {
        situacao,
        valorEnviado: null,
        enviadoEm: null,
        respondidoEm: null,
      };
    }
    const respondida =
      obra.situacao === 'aprovado' || obra.situacao === 'recusado';
    if (situacao === 'enviado') {
      // Desfazer a resposta do cliente mantem o envio como estava.
      return respondida
        ? {
            situacao,
            valorEnviado: obra.valorEnviado,
            enviadoEm: obra.enviadoEm,
            respondidoEm: null,
          }
        : {
            situacao,
            valorEnviado: await this.valorAtual(obra),
            enviadoEm: dia,
            respondidoEm: null,
          };
    }
    if (obra.enviadoEm && dia < obra.enviadoEm)
      throw new BadRequestException(
        'A resposta do cliente não pode ser antes do envio',
      );
    // Respondido sem ter passado por "enviado": o envio vale na mesma data.
    return {
      situacao,
      valorEnviado: obra.valorEnviado ?? (await this.valorAtual(obra)),
      enviadoEm: obra.enviadoEm ?? dia,
      respondidoEm: dia,
    };
  }

  private async valorAtual(obra: Obra): Promise<number> {
    if (obra.precoMetodo === null)
      throw new BadRequestException(
        'Esta obra ainda não tem preço. Abra "Calcular obra" e forme o preço antes de enviar.',
      );
    const { resumo } = await this.calculo.preco(obra.id);
    if (!(resumo.valorVenda > 0))
      throw new BadRequestException(
        'O preço desta obra está zerado. Confira os itens e o cálculo antes de enviar.',
      );
    return Math.round(resumo.valorVenda * 100) / 100;
  }
}
