import { Logger } from '@nestjs/common';
import type { JwtModuleOptions } from '@nestjs/jwt';

const SEGREDO_DEV = 'segredo-apenas-para-desenvolvimento';

type Validade = NonNullable<JwtModuleOptions['signOptions']>['expiresIn'];

/** Opcoes do JWT lidas do ambiente: JWT_SECRET e JWT_EXPIRES_IN. */
export function jwtOptions(
  env: Record<string, string | undefined> = process.env,
): JwtModuleOptions {
  let secret = env.JWT_SECRET;
  if (!secret) {
    if (env.NODE_ENV === 'production') {
      throw new Error('Defina JWT_SECRET para rodar em produção.');
    }
    new Logger('Auth').warn(
      'JWT_SECRET não definido: usando o segredo de desenvolvimento.',
    );
    secret = SEGREDO_DEV;
  }
  return {
    secret,
    signOptions: { expiresIn: (env.JWT_EXPIRES_IN ?? '8h') as Validade },
  };
}
