import "server-only";

import { getMailer, getMailFrom } from "@/lib/mail/mailer";
import { createEmailVerificationCode } from "@/lib/auth/email-verification";
import { emailVerificationTemplate } from "@/modules/notifications/templates/email-verification";

export async function sendEmailVerificationCode(params: { userId: string; email: string }) {
  const { code, expiresAt } = await createEmailVerificationCode(params.userId);
  const expiresMinutes = Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / (60 * 1000)));
  const template = emailVerificationTemplate({ code, expiresMinutes });

  const transporter = getMailer();
  await transporter.sendMail({
    from: getMailFrom(),
    to: params.email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });

  return { expiresAt, templateVersion: template.version };
}

export async function sendEmailVerificationCodeJob(params: { userId: string; email: string }) {
  // Background job entrypoint: sends the verification code email.
  await sendEmailVerificationCode(params);
}
