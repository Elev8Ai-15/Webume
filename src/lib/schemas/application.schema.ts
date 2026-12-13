import { z } from "zod";
import type { ProfileData } from "@/lib/types/profile";
export const tailoredProfileSchema = z.object({
  coverLetter: z.string().min(1).max(4000),
  practice: z
    .array(
      z.object({ question: z.string().max(400), guide: z.string().max(600) }),
    )
    .min(1)
    .max(5),
  tailoredProfile: z.object({
    basics: z.object({
      name: z.string(),
      title: z.string(),
      tagline: z.string().default(""),
      summary: z.string(),
      email: z.string().default(""),
      phone: z.string().default(""),
      location: z.string().default(""),
    }),
    experience: z.array(
      z.object({
        company: z.string(),
        role: z.string(),
        startDate: z.string(),
        endDate: z.string(),
        description: z.string(),
        highlights: z.array(z.string()).default([]),
        relevanceScore: z.number().min(0).max(100).default(0),
      }),
    ),
    skills: z.array(z.string()),
    education: z.array(
      z.object({
        degree: z.string(),
        school: z.string(),
        year: z.string(),
        details: z.string().default(""),
      }),
    ),
    certifications: z.array(z.string()).default([]),
  }),
  matchAnalysis: z.object({
    overallScore: z.number().min(0).max(100),
    matchedKeywords: z.array(z.string()),
    missingKeywords: z.array(z.string()).default([]),
    strengths: z.array(z.string()).default([]),
    suggestions: z.array(z.string()).default([]),
  }),
});

export type TailorResult = z.infer<typeof tailoredProfileSchema>;

// Drafts created before the application bundle have just the resume and analysis.
export const savedDraftSchema = tailoredProfileSchema.extend({
  coverLetter: z.string().default(""),
  practice: tailoredProfileSchema.shape.practice.default([]),
});
export type SavedDraft = TailorResult & { draftId: string };
export function resumeFromDraft(saved: unknown): ProfileData | null {
  const result = savedDraftSchema.safeParse(saved);
  if (!result.success) return null;
  const { basics, experience, skills, education, certifications } =
    result.data.tailoredProfile;
  return {
    basics: { ...basics, linkedin: "", website: "" },
    skills,
    education,
    certifications,
    achievements: [],
    experience: experience.map(
      ({ company, role, startDate, endDate, description, highlights }) => ({
        company,
        role,
        startDate,
        endDate,
        description,
        responsibilities: highlights,
        metrics: [],
        dayInLife: [],
        companyInfo: {
          website: "",
          domain: "",
          industry: "",
          location: "",
          size: "",
          description: "",
        },
      }),
    ),
  };
}
