export const EMAIL_VERIFICATION_TEMPLATE_VERSION = "email-verification-code-v1";

export function emailVerificationTemplate(params: { code: string; expiresMinutes: number }) {
  const subject = "Your ArtVault verification code";
  const text = [
    "Verify your ArtVault email address",
    "",
    `Your one-time verification code is: ${params.code}`,
    `This code expires in ${params.expiresMinutes} minutes and can be used once.`,
    "",
    "If you did not create an ArtVault account, you can ignore this message.",
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#1a1a1a">
      <h1 style="font-size:20px;margin:0 0 16px">Verify your ArtVault email address</h1>
      <p style="margin:0 0 12px">Use this one-time verification code:</p>
      <p style="margin:0 0 16px;font-size:28px;letter-spacing:4px;font-weight:700">${params.code}</p>
      <p style="margin:0 0 16px">This code expires in ${params.expiresMinutes} minutes and can be used once.</p>
      <p style="margin:0;color:#666;font-size:12px">If you did not create an ArtVault account, you can ignore this message.</p>
    </div>
  `.trim();

  return { subject, text, html, version: EMAIL_VERIFICATION_TEMPLATE_VERSION };
}
