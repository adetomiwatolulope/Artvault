import type { ArtworkStatus } from "@prisma/client";

export function artworkStatusLabel(status: ArtworkStatus | string): string {
  switch (status) {
    case "VERIFIED":
      return "Verified";
    case "PENDING_VERIFICATION":
      return "Pending verification";
    case "DISPUTED":
      return "Disputed";
    case "DRAFT":
      return "Draft";
    default:
      return String(status).replaceAll("_", " ");
  }
}

export function artworkStatusTone(status: ArtworkStatus | string): { bg: string; fg: string; border: string } {
  switch (status) {
    case "VERIFIED":
      return {
        bg: "var(--av-primitives-success-colors-success-95, #dcfee8)",
        fg: "var(--av-primitives-success-colors-success-20, #036324)",
        border: "var(--av-primitives-success-colors-success-80, #9cfcbd)",
      };
    case "PENDING_VERIFICATION":
      return {
        bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)",
        fg: "var(--av-primitives-warning-colors-warning-20, #5f3f07)",
        border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)",
      };
    case "DISPUTED":
      return {
        bg: "var(--av-primitives-error-colors-error-95, #fddede)",
        fg: "var(--av-primitives-error-colors-error-20, #5f0708)",
        border: "var(--av-primitives-error-colors-error-80, #f8a0a1)",
      };
    default:
      return {
        bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)",
        fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)",
        border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)",
      };
  }
}

export function duplicateVerdictLabel(verdict: string): string {
  switch (verdict) {
    case "CONFIRMED_MATCH":
      return "Confirmed match";
    case "FALSE_POSITIVE":
      return "False positive";
    default:
      return "Pending review";
  }
}

export function duplicateVerdictTone(verdict: string): { bg: string; fg: string; border: string } {
  switch (verdict) {
    case "CONFIRMED_MATCH":
      return {
        bg: "var(--av-primitives-error-colors-error-95, #fddede)",
        fg: "var(--av-primitives-error-colors-error-20, #5f0708)",
        border: "var(--av-primitives-error-colors-error-80, #f8a0a1)",
      };
    case "FALSE_POSITIVE":
      return {
        bg: "var(--av-primitives-success-colors-success-95, #dcfee8)",
        fg: "var(--av-primitives-success-colors-success-20, #036324)",
        border: "var(--av-primitives-success-colors-success-80, #9cfcbd)",
      };
    default:
      return {
        bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)",
        fg: "var(--av-primitives-warning-colors-warning-20, #5f3f07)",
        border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)",
      };
  }
}
