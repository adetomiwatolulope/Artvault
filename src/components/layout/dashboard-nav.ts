import type { ComponentType, SVGProps } from "react";
import type { UserRole } from "@prisma/client";
import {
  OverviewIcon,
  CollectionsIcon,
  RegisterArtworkIcon,
  TransfersIcon,
  VerifyProvenanceIcon,
  ConsentRequestsIcon,
  DisputesIcon,
  BillingIcon,
  NotificationsIcon,
} from "@/components/ui/icons";

export type NavPhase = 1 | 2 | 3;
export type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  phase: NavPhase;
  roles: UserRole[] | "ALL_AUTHENTICATED";
  description: string;
};

export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: OverviewIcon, phase: 1, roles: "ALL_AUTHENTICATED", description: "Account activity summary" },
  { href: "/collections", label: "Collections", icon: CollectionsIcon, phase: 1, roles: ["ARTIST", "GALLERY", "COLLECTOR", "PLATFORM_REVIEWER"], description: "Your registered artwork records" },
  { href: "/review", label: "Verification Queue", icon: VerifyProvenanceIcon, phase: 1, roles: ["PLATFORM_REVIEWER"], description: "Review submitted artwork verification" },
  { href: "/register-artwork", label: "Register Artwork", icon: RegisterArtworkIcon, phase: 1, roles: ["ARTIST"], description: "Register your own physical artwork" },
  { href: "/transfers", label: "Transfers", icon: TransfersIcon, phase: 1, roles: ["ARTIST", "COLLECTOR"], description: "Ownership transfer requests" },
  { href: "/verify-provenance", label: "Verify Provenance", icon: VerifyProvenanceIcon, phase: 1, roles: ["ARTIST", "GALLERY", "COLLECTOR", "PLATFORM_REVIEWER"], description: "Inspect artwork provenance history" },
  { href: "/consent-requests", label: "Consent Requests", icon: ConsentRequestsIcon, phase: 2, roles: ["ARTIST", "GALLERY"], description: "Gallery registration consent workflow" },
  { href: "/disputes", label: "Disputes", icon: DisputesIcon, phase: 2, roles: ["ARTIST", "COLLECTOR", "PLATFORM_REVIEWER", "SUPER_ADMIN"], description: "Dispute cases and review" },
  { href: "/plans-billing", label: "Plans & Billing", icon: BillingIcon, phase: 3, roles: ["ARTIST", "GALLERY", "COLLECTOR"], description: "Plans and billing" },
  { href: "/notifications", label: "Notifications", icon: NotificationsIcon, phase: 1, roles: "ALL_AUTHENTICATED", description: "Account notifications" },
];

export function canAccessNav(item: NavItem, role: UserRole): boolean {
  if (item.roles === "ALL_AUTHENTICATED") return true;
  return item.roles.includes(role);
}

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(href + "/");
}
