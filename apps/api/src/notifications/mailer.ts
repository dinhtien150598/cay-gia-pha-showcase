import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

// Trừu tượng hoá gửi email để test thay thế được (worker gửi mail qua Mailpit ở dev).
export const MAILER = Symbol('MAILER');
export interface Mailer {
  send(options: { to: string; subject: string; text: string; html: string }): Promise<void>;
}
@Injectable()
export class SmtpMailer implements Mailer {
  private readonly transport: nodemailer.Transporter;
  private readonly from: string;
  constructor(config: ConfigService) {
    this.transport = nodemailer.createTransport(config.get('SMTP_URL') ?? 'smtp://localhost:1025');
    this.from = config.get('MAIL_FROM') ?? 'Cây Gia Phả <no-reply@caygiapha.local>';
  }
  async send(options: { to: string; subject: string; text: string; html: string }): Promise<void> {
    await this.transport.sendMail({ from: this.from, ...options });
  }
}
