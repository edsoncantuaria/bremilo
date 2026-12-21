import nodemailer from 'nodemailer';

export async function sendResetEmail(email: string, token: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) throw new Error('SMTP não configurado: defina SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e SMTP_FROM.');
  const transport = nodemailer.createTransport({
    host, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === '1',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
  });
  const appUrl = process.env.APP_URL || 'http://localhost:8787';
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER || 'bremilo@localhost', to: email,
    subject: 'Bremilo — redefinir senha',
    text: `Redefinição de senha no Bremilo. Abrir este link em até 1 hora: ${appUrl}/?reset=${token}\nSe a solicitação não foi feita por esta conta, ignorar esta mensagem.`,
  });
}
