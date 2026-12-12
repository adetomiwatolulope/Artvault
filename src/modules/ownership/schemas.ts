import { z } from "zod";

export const INITIATE_TRANSFER_EMAIL_MAX = 320;

export const initiateTransferSchema = z.object({
  artworkId: z.string().trim().min(1, "Select an artwork."),
  newOwnerEmail: z
    .string()
    .trim()
    .min(1, "Enter the new owner's email address.")
    .max(INITIATE_TRANSFER_EMAIL_MAX, "Email address is too long.")
    .email("Enter a valid email address."),
});

export type InitiateTransferInput = z.infer<typeof initiateTransferSchema>;
