import { experienceInputSchema } from "@/lib/schemas/experience.schema";
import { z } from "zod";
import { profileDataSchema } from "@/lib/schemas/profile.schema";
import type { Experience } from "@/lib/types/profile";

export function jobKey(
  job: Pick<Experience, "company" | "role" | "startDate">,
) {
  return JSON.stringify(
    [job.company, job.role, job.startDate].map((s) =>
      s.trim().replace(/\s+/g, " ").toLowerCase(),
    ),
  );
}
export const reviewedSchema = z.object({
  profile: profileDataSchema.extend({
    experience: z.array(experienceInputSchema).max(60),
  }),
  header: z.boolean(),
  publish: z.boolean(),
});
export type ReviewedImport = z.input<typeof reviewedSchema>;
