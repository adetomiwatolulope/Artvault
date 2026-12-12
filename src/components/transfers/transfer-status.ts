export type TransferStatusValue =
  | "PENDING"
  | "ACCEPTED_BY_CURRENT_OWNER"
  | "ACCEPTED_BY_NEW_OWNER"
  | "CONFIRMED"
  | "FROZEN"
  | "CANCELLED";

export function transferStatusLabel(status: string): string {
  switch (status) {
    case "PENDING": return "Pending";
    case "ACCEPTED_BY_CURRENT_OWNER": return "Accepted by Current Owner";
    case "ACCEPTED_BY_NEW_OWNER": return "Accepted by New Owner";
    case "CONFIRMED": return "Confirmed";
    case "FROZEN": return "Frozen — Under Review";
    case "CANCELLED": return "Cancelled";
    default: return status;
  }
}

export function transferStatusTone(status: string): { bg: string; fg: string; border: string } {
  switch (status) {
    case "CONFIRMED":
      return {
        bg: "var(--av-primitives-success-colors-success-95, #dcfee8)",
        fg: "var(--av-primitives-success-colors-success-20, #036324)",
        border: "var(--av-primitives-success-colors-success-80, #9cfcbd)",
      };
    case "PENDING":
      return {
        bg: "var(--av-primitives-warning-colors-warning-95, #fdf1de)",
        fg: "var(--av-primitives-warning-colors-warning-20, #5f3f07)",
        border: "var(--av-primitives-warning-colors-warning-80, #f8d8a0)",
      };
    case "FROZEN":
      return {
        bg: "var(--av-primitives-error-colors-error-95, #fddede)",
        fg: "var(--av-primitives-error-colors-error-20, #5f0708)",
        border: "var(--av-primitives-error-colors-error-80, #f8a0a1)",
      };
    case "CANCELLED":
      return {
        bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)",
        fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)",
        border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)",
      };
    case "ACCEPTED_BY_CURRENT_OWNER":
    case "ACCEPTED_BY_NEW_OWNER":
      return {
        bg: "var(--av-primitives-info-colors-info-95, #dee3fd)",
        fg: "var(--av-primitives-info-colors-info-20, #07155f)",
        border: "var(--av-primitives-info-colors-info-80, #a0aef8)",
      };
    default:
      return {
        bg: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)",
        fg: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)",
        border: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)",
      };
  }
}
