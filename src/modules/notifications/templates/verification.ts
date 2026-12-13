export const VERIFICATION_TEMPLATE_VERSION = "verification-v1";

export type VerificationNotificationKind = "approved" | "duplicate_confirmed";

type VerificationTemplateParams = {
  kind: VerificationNotificationKind;
  artworkTitle: string;
};

export type RenderedVerificationNotification = {
  key: string;
  title: string;
  body: string;
  version: string;
};

const KEYS: Record<VerificationNotificationKind, string> = {
  approved: "verification-approved",
  duplicate_confirmed: "verification-duplicate-confirmed",
};

const TITLES: Record<VerificationNotificationKind, string> = {
  approved: "Artwork verified",
  duplicate_confirmed: "Duplicate image confirmed",
};

export function verificationNotificationTemplate(params: VerificationTemplateParams): RenderedVerificationNotification {
  const { kind, artworkTitle } = params;

  const bodies: Record<VerificationNotificationKind, string> = {
    approved: `"${artworkTitle}" has been reviewed by an authorized platform reviewer and is now marked as verified. Verified artwork records are immutable; corrections are recorded as linked addenda.`,
    duplicate_confirmed: `A platform reviewer confirmed that an uploaded image for "${artworkTitle}" matches another registered artwork. This artwork remains pending verification, and ownership will not progress automatically. Review the record before continuing.`,
  };

  return {
    key: KEYS[kind],
    title: TITLES[kind],
    body: bodies[kind],
    version: VERIFICATION_TEMPLATE_VERSION,
  };
}
