import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Request } from 'express';

/** Dados do usuario gravados no token JWT. */
export interface UsuarioToken {
  /** Id do usuario. */
  sub: number;
  email: string;
  nome: string;
}

export type RequestAutenticado = Request & { usuario?: UsuarioToken };

export const ROTA_PUBLICA = 'rotaPublica';

/** Libera a rota (ou o controller inteiro) do token JWT. Sem isto, toda rota exige login. */
export const Publica = () => SetMetadata(ROTA_PUBLICA, true);

/** Injeta o usuario do token: `metodo(@UsuarioAtual() usuario: UsuarioToken)`. */
export const UsuarioAtual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): UsuarioToken | undefined =>
    contexto.switchToHttp().getRequest<RequestAutenticado>().usuario,
);
