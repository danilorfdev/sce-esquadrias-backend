import { Injectable, Logger } from '@nestjs/common';
import { createTransport, Transporter } from 'nodemailer';

export interface Email {
  para: string;
  assunto: string;
  texto: string;
}

/**
 * Envia e-mails por SMTP: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e SMTP_FROM.
 * Sem SMTP_HOST, fora de producao, o e-mail sai so no log do servidor.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger('Email');
  private transporte?: Transporter;

  async enviar(email: Email): Promise<void> {
    const host = process.env.SMTP_HOST;
    if (!host) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          `SMTP_HOST não definido: e-mail "${email.assunto}" não foi enviado.`,
        );
      } else {
        this.logger.warn(
          `SMTP_HOST não definido. E-mail para ${email.para} (${email.assunto}):\n${email.texto}`,
        );
      }
      return;
    }

    const porta = Number(process.env.SMTP_PORT ?? 587);
    this.transporte ??= createTransport({
      host,
      port: porta,
      secure: porta === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? '' }
        : undefined,
    });
    await this.transporte.sendMail({
      from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
      to: email.para,
      subject: email.assunto,
      text: email.texto,
    });
  }
}
