import type { ProfileData } from '@/lib/types/profile'

// Project a portable subset. Never serialize the entire User or associated documents.
export function projectCareer(p: ProfileData) {
  const { name, title, summary, location } = p.basics
  return {
    basics: { name, title, summary, location },
    skills: p.skills,
    experience: p.experience.map(
      ({ role, company, startDate, endDate, description, responsibilities, metrics }) => ({
        role,
        company,
        startDate,
        endDate,
        description,
        responsibilities,
        metrics: metrics.map(({ value, label }) => ({ value, label })),
      }),
    ),
  }
}
