import { z } from "zod";

export const duplicateVerdictSchema = z.object({
  flagId: z.string().uuid(),
  verdict: z.enum(["CONFIRMED_MATCH", "FALSE_POSITIVE"]),
});

export type DuplicateVerdictInput = z.infer<typeof duplicateVerdictSchema>;

export const artworkIdSchema = z.string().uuid();
