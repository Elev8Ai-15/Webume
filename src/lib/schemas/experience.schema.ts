import { z } from "zod";
import { careerStoriesSchema } from "./profile.schema";
export const experienceInputSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(200),
  role: z.string().trim().min(1, "Role is required").max(200),
  startDate: z.string().trim().max(50).default(""),
  endDate: z.string().trim().max(50).default(""),
  description: z.string().trim().max(2000).default(""),
  responsibilities: z
    .array(z.string().trim().min(1).max(500))
    .max(50)
    .default([]),
  projects: careerStoriesSchema.optional(),
  challenges: careerStoriesSchema.optional(),
  dayInLife: z
    .array(
      z.object({
        time: z.string().trim().max(80),
        activity: z.string().trim().min(1, "Describe the activity").max(600),
      }),
    )
    .max(30)
    .optional(),
  companyInfo: z
    .object({
      location: z.string().trim().max(200),
      description: z.string().trim().max(1200),
      industry: z.string().trim().max(200),
      website: z.string().max(500),
      size: z.string().max(100),
      domain: z.string().max(300),
    })
    .optional(),
  metrics: z
    .array(
      z.object({
        value: z.string().trim().min(1).max(100),
        label: z.string().trim().min(1).max(200),
      }),
    )
    .max(20)
    .default([]),
});
