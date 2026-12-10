import "server-only";

import nodemailer from "nodemailer";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

export function getMailer() {
  const host = required("SMTP_HOST");
  const port = Number(process.env.SMTP_PORT ?? "587");
  const user = required("SMTP_USER");
  const pass = required("SMTP_PASS");

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export function getMailFrom() {
  return process.env.SMTP_FROM ?? process.env.SMTP_USER ?? "no-reply@artvault.local";
}
