export const TRANSFER_TEMPLATE_VERSION = "transfer-v1";

export type TransferNotificationKind =
  | "initiated"
  | "accepted_by_current_owner"
  | "accepted_by_new_owner"
  | "confirmed"
  | "frozen"
  | "cancelled";

type TransferTemplateParams = {
  kind: TransferNotificationKind;
  artworkTitle: string;
  initiatorEmail: string;
  newOwnerEmail: string;
};

export type RenderedTransferNotification = {
  key: string;
  title: string;
  body: string;
  version: string;
};

const KEYS: Record<TransferNotificationKind, string> = {
  initiated: "transfer-initiated",
  accepted_by_current_owner: "transfer-accepted-by-current-owner",
  accepted_by_new_owner: "transfer-accepted-by-new-owner",
  confirmed: "transfer-confirmed",
  frozen: "transfer-frozen",
  cancelled: "transfer-cancelled",
};

const TITLES: Record<TransferNotificationKind, string> = {
  initiated: "Transfer request received",
  accepted_by_current_owner: "Transfer accepted by current owner",
  accepted_by_new_owner: "Transfer accepted by new owner",
  confirmed: "Ownership transfer confirmed",
  frozen: "Transfer frozen pending review",
  cancelled: "Transfer request cancelled",
};

export function transferNotificationTemplate(params: TransferTemplateParams): RenderedTransferNotification {
  const { kind, artworkTitle, initiatorEmail, newOwnerEmail } = params;

  const bodies: Record<TransferNotificationKind, string> = {
    initiated: `A transfer request for "${artworkTitle}" has been initiated by ${initiatorEmail}. The intended new owner is ${newOwnerEmail}. Ownership will change only after both parties accept.`,
    accepted_by_current_owner: `The current owner ${initiatorEmail} has accepted the transfer request for "${artworkTitle}". The new owner must also accept before ownership changes.`,
    accepted_by_new_owner: `The intended new owner ${newOwnerEmail} has accepted the transfer request for "${artworkTitle}". The current owner must also accept before ownership changes.`,
    confirmed: `The ownership transfer for "${artworkTitle}" is complete. ${newOwnerEmail} is now the recorded owner. Previous ownership history is preserved.`,
    frozen: `The transfer request for "${artworkTitle}" has been frozen because of a conflicting ownership claim and cannot proceed until review is complete.`,
    cancelled: `The transfer request for "${artworkTitle}" has been cancelled and ownership has not changed.`,
  };

  return {
    key: KEYS[kind],
    title: TITLES[kind],
    body: bodies[kind],
    version: TRANSFER_TEMPLATE_VERSION,
  };
}
