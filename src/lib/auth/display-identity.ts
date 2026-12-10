import "server-only";

import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/auth/session";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export type UserDisplayIdentity = { initials: string; label: string; name: string };

export async function getUserDisplayIdentity(user: AuthenticatedUser): Promise<UserDisplayIdentity> {
  const roleLabel = user.role === "PLATFORM_REVIEWER" ? "Reviewer" : user.role === "SUPER_ADMIN" ? "Admin" : user.role.charAt(0) + user.role.slice(1).toLowerCase();

  if (user.role === "ARTIST") {
    const profile = await prisma.artistProfile.findUnique({ where: { userId: user.id }, select: { fullName: true } });
    if (profile?.fullName) return { initials: initials(profile.fullName), label: "Artist", name: profile.fullName };
  }
  if (user.role === "GALLERY") {
    const profile = await prisma.galleryProfile.findUnique({ where: { userId: user.id }, select: { name: true } });
    if (profile?.name) return { initials: initials(profile.name), label: "Gallery", name: profile.name };
  }
  const local = (user.email.split("@")[0] ?? "User").replace(/[._-]+/g, " ").trim();
  const name = local ? local.split(/\s+/).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ") : "User";
  return { initials: initials(local || "User"), label: roleLabel, name };
}
