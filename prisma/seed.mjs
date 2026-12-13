import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

async function loadEnv() {
  const envPath = path.join(process.cwd(), ".env");
  let raw;
  try {
    raw = await fs.readFile(envPath, "utf8");
  } catch {
    return;
  }
  const clean = raw.replace(/^\uFEFF/, "");
  for (const line of clean.split(/\r?\n/)) {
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
    if (!(key in process.env)) process.env[key] = value;
  }
}

await loadEnv();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set. Add it to .env before seeding.");
  process.exit(1);
}

const pool = new Pool({ connectionString, max: 4 });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "ArtVault#2026";
const STORAGE_ROOT = path.join(process.cwd(), ".artvault-private-storage");
const DAY = 24 * 60 * 60 * 1000;

const PNG_DUSK = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64"
);
const PNG_MASKS = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
  "base64"
);
const PNG_MARKET = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

function daysAgo(days) {
  return new Date(Date.now() - days * DAY);
}

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

async function storeDemoFile(artworkId, kind, bytes) {
  const id = crypto.randomUUID();
  const storageKey = `artworks/${artworkId}/${kind}/${id}`;
  const full = path.join(STORAGE_ROOT, storageKey);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, bytes, { flag: "wx" });
  return storageKey;
}

async function upsertAccount({ email, role, fullName }) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const identityStatus = role === "ARTIST" ? "PASSED" : "PENDING";

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      role,
      emailVerifiedAt: new Date(),
      ...(role === "ARTIST" ? { verificationStatus: "PASSED" } : {}),
    },
    create: {
      email,
      role,
      passwordHash,
      verificationStatus: identityStatus,
      emailVerifiedAt: new Date(),
    },
    select: { id: true, email: true, role: true },
  });

  let artistProfileId = null;
  if (role === "ARTIST") {
    const profile = await prisma.artistProfile.upsert({
      where: { userId: user.id },
      update: { fullName },
      create: { userId: user.id, fullName, bio: "Demo artist account for ArtVault verification review." },
      select: { id: true },
    });
    artistProfileId = profile.id;
  }

  return { ...user, artistProfileId };
}

async function ensureArtwork({ artistProfileId, title, medium, dimensions, creationDate, status, price, imageBytes, certificateBytes, addendumNote }) {
  const existing = await prisma.artwork.findFirst({
    where: { artistProfileId, title },
    select: { id: true, status: true },
  });
  if (existing) return { ...existing, created: false };

  const artworkId = crypto.randomUUID();
  const imageKey = await storeDemoFile(artworkId, "images", imageBytes);
  const certificateKey = certificateBytes
    ? await storeDemoFile(artworkId, "certificates", certificateBytes)
    : null;
  const cryptoHash = sha256(imageBytes);
  const perceptualHash = cryptoHash.slice(0, 16);

  const artwork = await prisma.artwork.create({
    data: {
      id: artworkId,
      artistProfileId,
      title,
      medium,
      dimensions,
      creationDate,
      status,
      priceAmountMinor: price?.amountMinor ?? null,
      priceCurrency: price?.currency ?? null,
      priceType: price?.type ?? null,
      images: {
        create: [{ storageKey: imageKey, cryptoHash, perceptualHash }],
      },
      ...(certificateKey
        ? { certificates: { create: [{ storageKey: certificateKey, fileHash: sha256(certificateBytes) }] } }
        : {}),
      ...(addendumNote
        ? { addenda: { create: [{ note: addendumNote, createdAt: daysAgo(6) }] } }
        : {}),
    },
    select: { id: true, status: true },
  });

  return { ...artwork, created: true };
}

async function main() {
  console.log("Seeding ArtVault demo data…");

  const reviewer = await upsertAccount({
    email: "reviewer@artvault.local",
    role: "PLATFORM_REVIEWER",
    fullName: "Platform Reviewer",
  });
  const artist = await upsertAccount({
    email: "artist@artvault.local",
    role: "ARTIST",
    fullName: "Ada Okafor",
  });
  const collector = await upsertAccount({
    email: "collector@artvault.local",
    role: "COLLECTOR",
    fullName: "Collector",
  });

  const dusk = await ensureArtwork({
    artistProfileId: artist.artistProfileId,
    title: "Lagos at Dusk",
    medium: "Oil on canvas",
    dimensions: "120 × 90 cm",
    creationDate: daysAgo(420),
    status: "VERIFIED",
    price: { amountMinor: 450_000_000, currency: "NGN", type: "ASKING_PRICE" },
    imageBytes: PNG_DUSK,
    certificateBytes: Buffer.from(
      "%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
      "utf8"
    ),
    addendumNote:
      "Clarification: the canvas was re-stretched in 2025. The original painted surface is unchanged.",
  });

  const masks = await ensureArtwork({
    artistProfileId: artist.artistProfileId,
    title: "Ancestral Masks",
    medium: "Acrylic and mixed media on board",
    dimensions: "80 × 60 cm",
    creationDate: daysAgo(200),
    status: "PENDING_VERIFICATION",
    price: { amountMinor: 275_000_000, currency: "NGN", type: "ESTIMATED_VALUE" },
    imageBytes: PNG_MASKS,
  });

  const market = await ensureArtwork({
    artistProfileId: artist.artistProfileId,
    title: "Market Day Study",
    medium: "Charcoal on paper",
    dimensions: "50 × 70 cm",
    creationDate: daysAgo(600),
    status: "VERIFIED",
    price: { amountMinor: null, currency: null, type: "NOT_FOR_SALE" },
    imageBytes: PNG_MARKET,
  });

  if (dusk.created) {
    await prisma.ownershipRecord.create({
      data: { artworkId: dusk.id, ownerId: artist.id, startedAt: daysAgo(410) },
    });
    await prisma.auditLog.createMany({
      data: [
        { userId: artist.id, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION", targetId: dusk.id, ipAddress: "127.0.0.1", createdAt: daysAgo(400) },
        { userId: reviewer.id, action: "ARTWORK_VERIFICATION_APPROVED", targetId: dusk.id, ipAddress: "127.0.0.1", createdAt: daysAgo(398) },
      ],
    });
    await prisma.notification.create({
      data: {
        userId: artist.id,
        channel: "IN_APP",
        template: JSON.stringify({
          key: "artwork.verified",
          title: "Artwork approved",
          body: "Lagos at Dusk was approved by a platform reviewer.",
          artworkId: dusk.id,
          href: `/collections/${dusk.id}`,
          actionLabel: "View artwork",
        }),
        sentAt: daysAgo(398),
        createdAt: daysAgo(398),
      },
    });
  }

  if (masks.created) {
    await prisma.ownershipRecord.create({
      data: { artworkId: masks.id, ownerId: artist.id, startedAt: daysAgo(190) },
    });
    await prisma.auditLog.create({
      data: { userId: artist.id, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION", targetId: masks.id, ipAddress: "127.0.0.1", createdAt: daysAgo(180) },
    });

    const sourceImage = await prisma.artworkImage.findFirst({
      where: { artworkId: masks.id },
      select: { id: true },
    });
    const matchedImage = await prisma.artworkImage.findFirst({
      where: { artworkId: dusk.id },
      select: { id: true },
    });
    if (sourceImage && matchedImage) {
      await prisma.duplicateFlag.create({
        data: {
          artworkImageId: sourceImage.id,
          matchedImageId: matchedImage.id,
          similarityScore: 0.93,
          reviewerVerdict: "PENDING",
        },
      });
    }
  }

  if (market.created) {
    await prisma.ownershipRecord.createMany({
      data: [
        { artworkId: market.id, ownerId: artist.id, startedAt: daysAgo(590), endedAt: daysAgo(120) },
        { artworkId: market.id, ownerId: collector.id, startedAt: daysAgo(120) },
      ],
    });
    await prisma.auditLog.createMany({
      data: [
        { userId: artist.id, action: "ARTWORK_SUBMITTED_FOR_VERIFICATION", targetId: market.id, ipAddress: "127.0.0.1", createdAt: daysAgo(560) },
        { userId: reviewer.id, action: "ARTWORK_VERIFICATION_APPROVED", targetId: market.id, ipAddress: "127.0.0.1", createdAt: daysAgo(555) },
        { userId: artist.id, action: "OWNERSHIP_TRANSFER_CONFIRMED", targetId: market.id, ipAddress: "127.0.0.1", createdAt: daysAgo(120) },
      ],
    });
  }

  console.log("Seed complete.");
  console.log(`  Reviewer:  reviewer@artvault.local / ${DEMO_PASSWORD}`);
  console.log(`  Artist:    artist@artvault.local / ${DEMO_PASSWORD}`);
  console.log(`  Collector: collector@artvault.local / ${DEMO_PASSWORD}`);
  console.log(`  Artworks:  Lagos at Dusk (verified), Ancestral Masks (pending + duplicate flag), Market Day Study (verified, transferred)`);
}

try {
  await main();
} catch (error) {
  console.error("Seed failed:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
  await pool.end();
}
