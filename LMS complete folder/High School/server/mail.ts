import nodemailer, { type Transporter } from 'nodemailer';
import { config } from './config';

export const mailReady = () => !!(config.smtpUrl && config.mailFrom);
let transport: Transporter | undefined;
export async function sendMail(to: string, subject: string, text: string) {
  transport ??= nodemailer.createTransport(config.smtpUrl);
  await transport.sendMail({ from: config.mailFrom, to, subject, text });
}
