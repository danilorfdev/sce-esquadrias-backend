import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Patch,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UpdateParametrosDto } from './dto/update-parametros.dto';
import { logoParaDataUrl, TAMANHO_MAXIMO_LOGO } from './logo';
import type { ArquivoEnviado } from './logo';
import { ParametrosService } from './parametros.service';

@ApiTags('Parâmetros')
@Controller('parametros')
export class ParametrosController {
  constructor(private readonly parametros: ParametrosService) {}

  @Get()
  obter() {
    return this.parametros.obter();
  }

  @Patch()
  atualizar(@Body() dto: UpdateParametrosDto) {
    return this.parametros.atualizar(dto);
  }

  @Get('logo')
  @ApiOperation({ summary: 'Logo dos relatórios, em data URL, ou null' })
  async logo(): Promise<{ logo: string | null }> {
    return { logo: await this.parametros.logo() };
  }

  @Put('logo')
  @ApiOperation({ summary: 'Grava a logo dos relatórios (PNG ou JPG, 1 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { arquivo: { type: 'string', format: 'binary' } },
    },
  })
  @ApiPayloadTooLargeResponse({ description: 'Arquivo maior que 1 MB' })
  @UseInterceptors(
    FileInterceptor('arquivo', { limits: { fileSize: TAMANHO_MAXIMO_LOGO } }),
  )
  async gravarLogo(
    @UploadedFile() arquivo: ArquivoEnviado | undefined,
  ): Promise<{ logo: string }> {
    const logo = logoParaDataUrl(arquivo);
    await this.parametros.gravarLogo(logo);
    return { logo };
  }

  @Delete('logo')
  @HttpCode(204)
  @ApiOperation({ summary: 'Tira a logo dos relatórios' })
  removerLogo(): Promise<void> {
    return this.parametros.gravarLogo(null);
  }
}
