import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const smtpUrl = this.config.get<string>('SMTP_URL');
    this.from = this.config.get<string>(
      'MAIL_FROM',
      'EsgisHub <no-reply@esgishub.local>',
    );
    this.transporter = smtpUrl ? nodemailer.createTransport(smtpUrl) : null;

    if (!this.transporter) {
      this.logger.warn(
        'SMTP_URL absent : les emails sont écrits dans les logs (mode développement).',
      );
    }
  }

  async send(
    to: string,
    subject: string,
    text: string,
    html?: string,
  ): Promise<void> {
    if (!this.transporter) {
      this.logger.log(
        `[mail:dev] to=${to} | subject="${subject}"\n${text}`,
      );
      return;
    }

    await this.transporter.sendMail({
      from: this.from,
      to,
      subject,
      text,
      html,
    });
  }

  emailVerificationEmail(
    to: string,
    link: string,
    fullname: string,
  ): Promise<void> {
    return this.send(
      to,
      'Vérifiez votre adresse email EsgisHub',
      `Bonjour ${fullname},\n\n` +
        `Pour activer votre compte EsgisHub, ouvrez ce lien :\n${link}\n\n` +
        'Ce lien expire dans 24 heures. Si vous n’êtes pas à l’origine de cette inscription, ignorez cet email.',
      `<p>Bonjour ${fullname},</p><p>Pour activer votre compte EsgisHub, cliquez sur ce lien :</p><p><a href="${link}">${link}</a></p><p>Ce lien expire dans 24 heures.</p>`,
    );
  }

  passwordResetEmail(to: string, link: string, fullname: string): Promise<void> {
    return this.send(
      to,
      'Réinitialisation de votre mot de passe EsgisHub',
      `Bonjour ${fullname},\n\n` +
        `Pour réinitialiser votre mot de passe, ouvrez ce lien :\n${link}\n\n` +
        'Ce lien expire dans 1 heure. Si vous n’êtes pas à l’origine de cette demande, ignorez cet email.',
      `<p>Bonjour ${fullname},</p><p>Pour réinitialiser votre mot de passe, cliquez sur ce lien :</p><p><a href="${link}">${link}</a></p><p>Ce lien expire dans 1 heure.</p>`,
    );
  }
}

@Global()
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
