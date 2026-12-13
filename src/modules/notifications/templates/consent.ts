export const CONSENT_TEMPLATE_VERSION = "consent-v1";

export type ConsentNotificationKind = "requested" | "accepted" | "declined";

type ConsentTemplateParams = {
  kind: ConsentNotificationKind;
  artistName: string;
  galleryName: string;
  artworkTitle: string;
};

export type RenderedConsentNotification = {
  key: string;
  title: string;
  body: string;
  version: string;
};

const KEYS: Record<ConsentNotificationKind, string> = {
  requested: "consent-requested",
  accepted: "consent-accepted",
  declined: "consent-declined",
};

const TITLES: Record<ConsentNotificationKind, string> = {
  requested: "Gallery registration consent requested",
  accepted: "Artist consent accepted",
  declined: "Artist consent declined",
};

export function consentNotificationTemplate(params: ConsentTemplateParams): RenderedConsentNotification {
  const { kind, artistName, galleryName, artworkTitle } = params;

  const bodies: Record<ConsentNotificationKind, string> = {
    requested: `${galleryName} has asked ${artistName} to consent to registering "${artworkTitle}". No artwork record is created until the artist accepts this specific request.`,
    accepted: `${artistName} accepted ${galleryName}'s registration request for "${artworkTitle}". A draft artwork record has been created for the artist; the artwork still needs images and verification.`,
    declined: `${artistName} declined ${galleryName}'s registration request for "${artworkTitle}". No artwork record was created.`,
  };

  return {
    key: KEYS[kind],
    title: TITLES[kind],
    body: bodies[kind],
    version: CONSENT_TEMPLATE_VERSION,
  };
}
