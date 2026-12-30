import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CadastroDto } from './dto/cadastro.dto';
import {
  EsqueciSenhaDto,
  MensagemDto,
  RedefinirSenhaDto,
} from './dto/senha.dto';
import { PerfilDto, TrocarSenhaDto, UpdatePerfilDto } from './dto/perfil.dto';
import { Publica, UsuarioAtual } from './auth.decorators';
import type { UsuarioToken } from './auth.decorators';
import { AuthService } from './auth.service';
import { LoginDto, LoginRespostaDto, UsuarioLogadoDto } from './dto/login.dto';

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publica()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Entra com e-mail e senha e devolve o token JWT' })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha inválidos' })
  login(@Body() dto: LoginDto): Promise<LoginRespostaDto> {
    return this.auth.login(dto.email, dto.senha);
  }

  @Publica()
  @Post('cadastro')
  @ApiOperation({
    summary: 'Cadastra o usuário e devolve o token JWT, já logado',
  })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  cadastro(@Body() dto: CadastroDto): Promise<LoginRespostaDto> {
    return this.auth.cadastrar(dto);
  }

  @Publica()
  @Post('esqueci-senha')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Envia por e-mail o link para criar uma nova senha',
    description:
      'A resposta é a mesma quando o e-mail não está cadastrado, para não revelar quem tem conta.',
  })
  async esqueciSenha(@Body() dto: EsqueciSenhaDto): Promise<MensagemDto> {
    await this.auth.esqueciSenha(dto.email);
    return {
      mensagem:
        'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.',
    };
  }

  @Publica()
  @Post('redefinir-senha')
  @HttpCode(200)
  @ApiOperation({ summary: 'Troca a senha com o token recebido por e-mail' })
  @ApiBadRequestResponse({ description: 'Link inválido ou expirado' })
  async redefinirSenha(@Body() dto: RedefinirSenhaDto): Promise<MensagemDto> {
    await this.auth.redefinirSenha(dto.token, dto.senha);
    return { mensagem: 'Senha alterada. Faça o login com a nova senha.' };
  }

  @Get('eu')
  @ApiOperation({ summary: 'Usuário do token enviado' })
  eu(@UsuarioAtual() usuario: UsuarioToken): Promise<UsuarioLogadoDto> {
    return this.auth.usuarioAtual(usuario.sub);
  }

  @Get('perfil')
  @ApiOperation({ summary: 'Dados do perfil do usuário do token' })
  perfil(@UsuarioAtual() usuario: UsuarioToken): Promise<PerfilDto> {
    return this.auth.perfil(usuario.sub);
  }

  @Patch('perfil')
  @ApiOperation({
    summary: 'Altera nome, e-mail e telefone do próprio usuário',
  })
  @ApiBadRequestResponse({ description: 'Senha atual incorreta' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  alterarPerfil(
    @UsuarioAtual() usuario: UsuarioToken,
    @Body() dto: UpdatePerfilDto,
  ): Promise<PerfilDto> {
    return this.auth.alterarPerfil(usuario.sub, dto);
  }

  @Post('trocar-senha')
  @HttpCode(200)
  @ApiOperation({ summary: 'Troca a própria senha, conferindo a atual' })
  @ApiBadRequestResponse({ description: 'Senha atual incorreta' })
  async trocarSenha(
    @UsuarioAtual() usuario: UsuarioToken,
    @Body() dto: TrocarSenhaDto,
  ): Promise<MensagemDto> {
    await this.auth.trocarSenha(usuario.sub, dto);
    return { mensagem: 'Senha alterada.' };
  }
}
