import {
  careerStoriesSchema,
  companyInfoSchema,
  dayInLifeEntrySchema,
} from "@/lib/schemas/profile.schema";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type {
  CompanyInfo,
  Experience as ExperienceData,
  ProfileData,
} from "@/lib/types/profile";

const EMPTY_COMPANY_INFO: CompanyInfo = {
  website: "",
  domain: "",
  industry: "",
  location: "",
  size: "",
  description: "",
};

// Header data that stays on User.profileData after the relational split.
type ProfileHeader = Omit<ProfileData, "experience">;

export type UserWithExperiences = Prisma.UserGetPayload<{
  include: { experiences: { include: { metrics: true } } };
}>;

export const experiencesInclude = {
  experiences: {
    orderBy: { displayOrder: "asc" as const },
    include: { metrics: true },
  },
};

/**
 * Rebuild the ProfileData shape (consumed by renderer/tailor/ATS) from
 * relational Experience rows + the header JSON on User.profileData.
 * Returns null when the user has no profile yet.
 */
export function assembleProfileData(
  user: UserWithExperiences,
): ProfileData | null {
  const header = user.profileData as unknown as ProfileHeader | null;
  if (!header?.basics) return null;

  const experience = user.experiences.map(assembleExperience);

  return {
    basics: header.basics,
    experience,
    skills: header.skills ?? [],
    achievements: header.achievements ?? [],
    education: header.education ?? [],
    certifications: header.certifications ?? [],
  };
}

export function assembleExperience(
  exp: UserWithExperiences["experiences"][number],
): ExperienceData & { id: string } {
  return {
    id: exp.id,
    company: exp.company,
    companyInfo:
      companyInfoSchema.safeParse(exp.companyInfo).data ?? EMPTY_COMPANY_INFO,
    role: exp.role,
    startDate: exp.startDate,
    endDate: exp.endDate,
    description: exp.description,
    responsibilities: exp.responsibilities,
    dayInLife: dayInLifeEntrySchema.array().safeParse(exp.dayInLife).data ?? [],
    projects: careerStoriesSchema.safeParse(exp.projects).data ?? [],
    challenges: careerStoriesSchema.safeParse(exp.challenges).data ?? [],
    metrics: exp.metrics.map((m) => ({ value: m.value, label: m.label })),
  };
}

export async function getProfileByClerkId(clerkId: string) {
  const user = await db.user.findUnique({
    where: { clerkId },
    include: { ...experiencesInclude, subscription: true },
  });
  if (!user) return null;
  return { user, profileData: assembleProfileData(user) };
}

export async function getProfileBySlug(slug: string) {
  const user = await db.user.findUnique({
    where: { slug },
    include: experiencesInclude,
  });
  if (!user) return null;
  return { user, profileData: assembleProfileData(user) };
}
