import { z } from "zod";

export const artworkAddendumSchema = z.object({
  note: z
    .string()
    .trim()
    .min(10, { message: "Addendum note must be at least 10 characters." })
    .max(2000, { message: "Addendum note must be 2,000 characters or fewer." }),
});

export type ArtworkAddendumInput = z.infer<typeof artworkAddendumSchema>;
