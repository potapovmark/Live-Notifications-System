import nodemailer, { Transporter } from 'nodemailer';
import { NotificationPayload } from '../types/notifications';

export class EmailService {
  private transporter: Transporter;

  constructor() {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !port || !user || !pass) {
      throw new Error('SMTP configuration is missing');
    }
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  }

  async sendNotificationEmail(to: string, payload: NotificationPayload): Promise<void> {
    const from = process.env.SMTP_FROM ?? process.env.SMTP_USER ?? '';
    if (!from) {
      throw new Error('SMTP_FROM is not configured');
    }
    await this.transporter.sendMail({
      from,
      to,
      subject: payload.title,
      html: this.buildHtmlTemplate(payload)
    });
  }

  private buildHtmlTemplate(payload: NotificationPayload): string {
    const actionLink = payload.actionUrl
      ? `<p><a href="${payload.actionUrl}" style="display:inline-block;padding:8px 16px;background-color:#2563eb;color:#ffffff;text-decoration:none;border-radius:4px;">Открыть</a></p>`
      : '';
    return `<!doctype html><html><body style="font-family:Arial,sans-serif;margin:0;padding:24px;background-color:#f8fafc;color:#0f172a;">` +
      `<h2 style="margin-bottom:12px;">${payload.title}</h2>` +
      `<p style="margin-bottom:16px;">${payload.message}</p>` +
      (payload.imageUrl ? `<img src="${payload.imageUrl}" alt="notification" style="max-width:100%;margin-bottom:16px;"/>` : '') +
      actionLink +
      `<p style="margin-top:24px;font-size:12px;color:#64748b;">Если вы не хотите получать такие письма, обновите настройки уведомлений.</p>` +
      `</body></html>`;
  }
}
