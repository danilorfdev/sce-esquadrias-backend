import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { METODOS_PRECO, type MetodoPreco } from '../preco';

export class FormarPrecoDto {
  @ApiProperty({
    enum: METODOS_PRECO,
    description:
      '1 R$/kg líquido · 2 R$/kg bruto · 3 % custos bruto + impostos · 4 R$/kg + acessórios · 5 R$/kg + multiplicador de acessórios · 6 % custos líquido + impostos · 8 matéria-prima + lucro · 9 + mão de obra + impostos · 0 + mão de obra',
  })
  @IsIn([...METODOS_PRECO], { message: 'Método de cálculo inválido' })
  metodo: MetodoPreco;

  @ApiProperty({ description: 'R$/kg ou percentual, conforme o método' })
  @IsNumber({}, { message: 'Favor informar o valor ou percentual.' })
  @Min(0)
  @Max(1000000)
  valor: number;

  @ApiPropertyOptional({
    description: 'Método 5: multiplicador dos acessórios',
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1000)
  valorAcessorios?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  arredondarAcessorios?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  arredondarValor?: boolean;
}
