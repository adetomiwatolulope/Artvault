#!/usr/bin/env node
/**
 * DEV-ONLY utility: set an account's identity verification status for local testing.
 *
 * Identity verification in Phase 1 is a provider-agnostic status gate. This script
 * does NOT implement or simulate a KYC provider decision process; it only lets a
 * developer change `User.verificationStatus` in a local database so Phase 1
 * registration flows can be exercised.
 *
 * Safety:
 * - Refuses to run when NODE_ENV is "production".
 * - Requires an explicit email and target status.
 * - Never touches artwork, ownership, or financial records.
 *
 * Usage:
 *   node --env-file=.env scripts/set-verification-status.mjs <email> <PENDING|PASSED|FAILED>
 *   npm run dev:verification -- <email> <PENDING|PASSED|FAILED>
 */

import { readFileSync } from "node:fs";
import process from "node:process";

const VALID_STATUSES = ["PENDING", "PASSED", "FAILED"];

function fail(message) {
  console.error(`\nDev verification status: ${message}\n`);
  process.exit(1);
}

function printUsage() {
  console.log(
    [
      "",
      "DEV-ONLY: set an account's identity verification status (local testing only).",
      "",
      "Usage:",
      "  npm run dev:verification -- <email> <PENDING|PASSED|FAILED>",
      "",
      "Example:",
      "  npm run dev:verification -- artist@example.com PASSED",
      "",
    ].join("\n")
  );
}

function loadLocalEnv() {
  if (process.env.DATABASE_URL) return;

  // Node's loadEnvFile does not tolerate a UTF-8 BOM on the first key, which is
  // common for Windows-authored .env files. Fall back to a small tolerant parser.
  try {
    process.loadEnvFile?.(".env");
  } catch {
    // .env may be absent; the manual parse below and the DATABASE_URL check report problems.
  }
  if (process.env.DATABASE_URL) return;

  try {
    let content = readFileSync(".env", "utf8");
    if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // .env may be absent; DATABASE_URL check below reports the real problem.
  }
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    fail("refusing to run in production. This is a local development utility only.");
  }

  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    return;
  }

  const [email, rawStatus] = args;
  if (!email || !rawStatus) {
    printUsage();
    fail("missing arguments.");
  }

  const status = rawStatus.toUpperCase();
  if (!VALID_STATUSES.includes(status)) {
    fail(`invalid status "${rawStatus}". Expected one of: ${VALID_STATUSES.join(", ")}.`);
  }

  loadLocalEnv();
  if (!process.env.DATABASE_URL) {
    fail("DATABASE_URL is not set. Copy .env.example to .env and configure DATABASE_URL.");
  }

  const { Pool } = await import("pg");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");

  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true, verificationStatus: true },
    });

    if (!user) {
      fail(`no account found for email "${email}".`);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { verificationStatus: status },
      select: { id: true, email: true, role: true, verificationStatus: true },
    });

    console.log(
      [
        "",
        "DEV-ONLY identity verification status updated.",
        `  email:  ${updated.email}`,
        `  role:   ${updated.role}`,
        `  before: ${user.verificationStatus}`,
        `  after:  ${updated.verificationStatus}`,
        "",
        "Sign out and back in (or refresh) so server-side checks read the new status.",
        "",
      ].join("\n")
    );
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

await main();
