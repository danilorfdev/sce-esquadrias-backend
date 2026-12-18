import type { INestApplicationContext } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { join } from 'node:path';
import { Repository } from 'typeorm';
import { CreateMaterialDto } from '../materiais/dto/create-material.dto';
import { MateriaisService } from '../materiais/materiais.service';
import { Material } from '../materiais/material.entity';
import { lerBtrieve } from './btrieve';
import { converterMaterial, perfisRepetidos } from './converter-material';
import { novaEtapa, RelatorioEtapa } from './relatorio';

const mensagens = (erros: ValidationError[], prefixo = ''): string[] =>
  erros.flatMap((e) => [
    ...Object.values(e.constraints ?? {}).map(
      (m) => `${prefixo}${e.property}: ${m}`,
    ),
    ...mensagens(e.children ?? [], `${prefixo}${e.property}.`),
  ]);

/**
 * Perfis, acessorios e vidros/chapas do CADESTOQ (pasta ESTOQUE).
 * Passa pelas regras da API (DTO + MateriaisService). Material ja importado (mesmo codigo antigo) e pulado.
 */
export async function importarMateriais(
  app: INestApplicationContext,
  pasta: string,
  simular: boolean,
): Promise<RelatorioEtapa> {
  const registros = lerBtrieve(
    join(pasta, 'ESTOQUE', 'CADESTOQ.BTR'),
    join(pasta, 'ESTOQUE', 'CADESTOQ.VAR'),
  );
  const relatorio = novaEtapa('materiais', registros.length);
  const repetidos = perfisRepetidos(registros);
  const servico = app.get(MateriaisService);
  const repositorio = app.get<Repository<Material>>(
    getRepositoryToken(Material),
  );
  const jaImportados = new Set(
    (await repositorio.find({ select: { codigoAntigo: true } }))
      .map((m) => m.codigoAntigo)
      .filter((c): c is string => !!c),
  );

  for (const registro of registros) {
    const { codigoAntigo, dto, avisos } = converterMaterial(
      registro,
      repetidos,
    );
    const linha = {
      codigoAntigo,
      codigo: dto.codigo,
      descricao: dto.descricao,
      motivo: '',
    };

    if (jaImportados.has(codigoAntigo)) {
      relatorio.pulados.push({ ...linha, motivo: 'já importado' });
      continue;
    }
    const instancia = plainToInstance(CreateMaterialDto, dto);
    const erros = mensagens(
      await validate(instancia, {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    if (erros.length) {
      relatorio.recusados.push({ ...linha, motivo: erros.join('; ') });
      continue;
    }
    for (const a of avisos) relatorio.avisos.push({ ...linha, motivo: a });
    if (!simular) {
      try {
        await servico.criar(instancia, codigoAntigo);
      } catch (e) {
        relatorio.recusados.push({
          ...linha,
          motivo: e instanceof Error ? e.message : String(e),
        });
        continue;
      }
    }
    relatorio.importados.push(linha);
  }
  return relatorio;
}
