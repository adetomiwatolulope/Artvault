import { z } from "zod";

export const registrationRequestSchema = z.object({
  artistEmail: z.string().trim().email().max(320),
  proposedTitle: z.string().trim().min(1).max(200),
  proposedMedium: z.string().trim().min(1).max(120),
  proposedDimensions: z.string().trim().min(1).max(120),
  proposedCreationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const consentResponseSchema = z.object({
  requestId: z.string().uuid(),
});

export type RegistrationRequestInput = z.infer<typeof registrationRequestSchema>;
export type ConsentResponseInput = z.infer<typeof consentResponseSchema>;
