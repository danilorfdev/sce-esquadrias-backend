import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash, hashSync } from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { EmailService } from '../email/email.service';
import { Usuario } from '../usuarios/usuario.entity';
import { UsuarioToken } from './auth.decorators';
import { CadastroDto } from './dto/cadastro.dto';
import { LoginRespostaDto, UsuarioLogadoDto } from './dto/login.dto';
import { PerfilDto, TrocarSenhaDto, UpdatePerfilDto } from './dto/perfil.dto';

const VALIDADE_RESET_MS = 60 * 60 * 1000;

const hashDoToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Endereco do front para o link do e-mail: FRONTEND_URL ou a primeira origem do CORS. */
const urlDoFrontend = (): string =>
  (
    process.env.FRONTEND_URL ??
    process.env.CORS_ORIGIN?.split(',')[0] ??
    'http://localhost:4200'
  )
    .trim()
    .replace(/\/+$/, '');

const CUSTO_BCRYPT = 10;
// Hash de uma senha qualquer: o login gasta o mesmo tempo quando o e-mail nao existe.
const HASH_FALSO = hashSync('senha-que-ninguem-usa', CUSTO_BCRYPT);

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Auth');

  constructor(
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
  ) {}

  /** Cria o primeiro usuario a partir de ADMIN_EMAIL e ADMIN_SENHA quando a tabela esta vazia. */
  async onApplicationBootstrap(): Promise<void> {
    if ((await this.usuarios.count()) > 0) return;

    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const senha = process.env.ADMIN_SENHA;
    if (!email || !senha) {
      this.logger.warn(
        'Nenhum usuário cadastrado. Defina ADMIN_EMAIL e ADMIN_SENHA no .env e reinicie para criar o primeiro.',
      );
      return;
    }
    if (senha.length < 8) {
      this.logger.error('ADMIN_SENHA precisa de no mínimo 8 caracteres.');
      return;
    }
    await this.usuarios.save(
      this.usuarios.create({
        nome: process.env.ADMIN_NOME?.trim() || 'Administrador',
        email,
        senhaHash: await hash(senha, CUSTO_BCRYPT),
      }),
    );
    this.logger.log(`Primeiro usuário criado: ${email}`);
  }

  async login(email: string, senha: string): Promise<LoginRespostaDto> {
    const usuario = await this.usuarios.findOne({
      where: { email },
      select: {
        id: true,
        nome: true,
        email: true,
        ativo: true,
        senhaHash: true,
      },
    });
    const senhaConfere = await compare(senha, usuario?.senhaHash ?? HASH_FALSO);
    if (!usuario || !usuario.ativo || !senhaConfere) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    return this.emitirToken(usuario);
  }

  /** Cria o usuario e ja devolve o token, como no login. */
  async cadastrar(dto: CadastroDto): Promise<LoginRespostaDto> {
    if (await this.usuarios.existsBy({ email: dto.email })) {
      throw new ConflictException('E-mail já cadastrado');
    }
    const usuario = await this.usuarios.save(
      this.usuarios.create({
        nome: dto.nome,
        email: dto.email,
        telefone: dto.telefone,
        senhaHash: await hash(dto.senha, CUSTO_BCRYPT),
        termosAceitosEm: new Date(),
      }),
    );
    return this.emitirToken(usuario);
  }

  /**
   * Gera o token de redefinicao e manda o link por e-mail. Nao diz se o e-mail
   * existe: quem chama recebe sempre a mesma resposta.
   */
  async esqueciSenha(email: string): Promise<void> {
    const usuario = await this.usuarios.findOneBy({ email, ativo: true });
    if (!usuario) return;

    const token = randomBytes(32).toString('hex');
    await this.usuarios.update(usuario.id, {
      resetTokenHash: hashDoToken(token),
      resetTokenExpiraEm: new Date(Date.now() + VALIDADE_RESET_MS),
    });

    const link = `${urlDoFrontend()}/redefinir-senha?token=${token}`;
    // Sem await: a resposta nao espera o SMTP nem muda de tempo conforme o e-mail existe.
    void this.email
      .enviar({
        para: usuario.email,
        assunto: 'Redefinição de senha - SCE Esquadrias',
        texto:
          `Olá, ${usuario.nome}.\n\n` +
          `Para criar uma nova senha, acesse o link abaixo (vale por 1 hora):\n${link}\n\n` +
          'Se você não pediu a troca de senha, ignore este e-mail.',
      })
      .catch((erro: unknown) =>
        this.logger.error(
          `Falha ao enviar e-mail de redefinição: ${String(erro)}`,
        ),
      );
  }

  /** Troca a senha com o token do e-mail. O token vale uma vez so. */
  async redefinirSenha(token: string, senha: string): Promise<void> {
    const usuario = await this.usuarios.findOne({
      where: { resetTokenHash: hashDoToken(token), ativo: true },
      select: { id: true, resetTokenExpiraEm: true },
    });
    if (
      !usuario?.resetTokenExpiraEm ||
      usuario.resetTokenExpiraEm.getTime() < Date.now()
    ) {
      throw new BadRequestException('Link inválido ou expirado');
    }
    await this.usuarios.update(usuario.id, {
      senhaHash: await hash(senha, CUSTO_BCRYPT),
      resetTokenHash: null,
      resetTokenExpiraEm: null,
    });
  }

  private async emitirToken(usuario: Usuario): Promise<LoginRespostaDto> {
    const payload: UsuarioToken = {
      sub: usuario.id,
      email: usuario.email,
      nome: usuario.nome,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      tokenType: 'Bearer',
      usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
    };
  }

  /** Dados atuais do usuario do token. Recusa quem foi removido ou desativado depois do login. */
  async usuarioAtual(id: number): Promise<UsuarioLogadoDto> {
    const usuario = await this.usuarios.findOneBy({ id, ativo: true });
    if (!usuario) throw new UnauthorizedException('Usuário inativo');
    return { id: usuario.id, nome: usuario.nome, email: usuario.email };
  }

  async perfil(id: number): Promise<PerfilDto> {
    const usuario = await this.usuarios.findOneBy({ id, ativo: true });
    if (!usuario) throw new UnauthorizedException('Usuário inativo');
    const { nome, email, telefone } = usuario;
    return { id, nome, email, telefone };
  }

  async alterarPerfil(id: number, dto: UpdatePerfilDto): Promise<PerfilDto> {
    const atual = await this.perfil(id);
    if (dto.email !== atual.email) {
      await this.conferirSenha(id, dto.senhaAtual ?? '');
      if (await this.usuarios.existsBy({ email: dto.email })) {
        throw new ConflictException('E-mail já cadastrado');
      }
    }
    await this.usuarios.update(id, {
      nome: dto.nome,
      email: dto.email,
      telefone: dto.telefone,
    });
    return this.perfil(id);
  }

  async trocarSenha(id: number, dto: TrocarSenhaDto): Promise<void> {
    await this.conferirSenha(id, dto.senhaAtual);
    await this.usuarios.update(id, {
      senhaHash: await hash(dto.novaSenha, CUSTO_BCRYPT),
      resetTokenHash: null,
      resetTokenExpiraEm: null,
    });
  }

  /** Erro 400, e nao 401: senha errada aqui nao pode encerrar a sessao no front. */
  private async conferirSenha(id: number, senha: string): Promise<void> {
    const usuario = await this.usuarios.findOne({
      where: { id, ativo: true },
      select: { id: true, senhaHash: true },
    });
    if (!usuario) throw new UnauthorizedException('Usuário inativo');
    if (!(await compare(senha, usuario.senhaHash))) {
      throw new BadRequestException('Senha atual incorreta');
    }
  }
}
