import type { ProfileData } from "@/lib/types/profile";

interface ATSResult {
  score: number;
  grade: string;
  matches: string[];
  suggestions: string[];
  tips: string[];
}

const COMMON_KEYWORDS = [
  "leadership",
  "management",
  "strategy",
  "analytics",
  "communication",
  "project management",
  "team",
  "budget",
  "revenue",
  "growth",
  "development",
  "implementation",
  "optimization",
  "collaboration",
  "stakeholder",
  "presentation",
  "reporting",
  "analysis",
  "planning",
];

export function calculateATSScore(profile: ProfileData): ATSResult {
  const profileText = professionalText(profile).toLowerCase();
  const skills = profile.skills ?? [];

  let score = 0;
  const matches: string[] = [];
  const missing: string[] = [];

  for (const keyword of COMMON_KEYWORDS) {
    if (profileText.includes(keyword.toLowerCase())) {
      score += 5;
      matches.push(keyword);
    } else {
      missing.push(keyword);
    }
  }

  // Completeness bonuses
  if (profile.basics?.name) score += 5;
  if (profile.basics?.email) score += 5;
  if (profile.basics?.phone) score += 3;
  if (profile.basics?.summary && profile.basics.summary.length > 100)
    score += 10;
  if (profile.experience?.length > 0) score += 15;
  if (profile.experience?.length > 2) score += 5;
  if (skills.length >= 5) score += 10;
  if (skills.length >= 10) score += 5;
  if (profile.education?.length > 0) score += 5;
  if (profile.achievements?.length > 0) score += 5;

  score = Math.min(100, score);

  const grade =
    score >= 90
      ? "A+"
      : score >= 80
        ? "A"
        : score >= 70
          ? "B"
          : score >= 60
            ? "C"
            : "D";

  const tips = [
    score < 70 ? "Add more quantifiable achievements with numbers" : null,
    skills.length < 10 ? "Add more relevant skills to improve matching" : null,
    !profile.basics?.summary ? "Add a professional summary" : null,
    profile.experience?.length < 2 ? "Add more work experience details" : null,
  ].filter((t): t is string => t !== null);

  return {
    score,
    grade,
    matches: matches.slice(0, 10),
    suggestions: missing
      .slice(0, 5)
      .map(
        (k) => `If supported by your experience, describe your work in "${k}"`,
      ),
    tips,
  };
}

const common = new Set(
  "the and for are with this that our your you will can from more have all any job jobs position title role about their they has who based work must ability years year required requirements preferred qualifications experience skills including strong team company within other well responsibilities include into such working able high looking candidate job description seeking join full time equal opportunity employer applicants may apply new excellent minimum one two plus each day status provide related use using ensure".split(
    " ",
  ),
);

function terms(s: string) {
  return (
    s.toLowerCase().match(/[\p{L}\p{N}]+(?:[+#]+|[./-][\p{L}\p{N}]+)*/gu) ?? []
  );
}

export function professionalText(profile: ProfileData) {
  return [
    profile.basics.title,
    profile.basics.summary,
    ...profile.skills,
    ...profile.certifications,
    ...profile.achievements.map((a) => a.title + " " + a.description),
    ...profile.education.map((e) => e.degree + " " + e.details),
    ...profile.experience.flatMap((e) => [
      e.role,
      e.description,
      ...e.responsibilities,
      ...e.metrics.map((m) => m.label),
      ...(e.projects ?? []).map((s) =>
        [s.title, s.detail, s.outcome].join(" "),
      ),
    ]),
  ].join(" ");
}

export function comparePosting(profileText: string, posting: string) {
  const have = new Set(terms(profileText));
  const frequencies = new Map<string, number>();
  for (const t of terms(posting.slice(0, 20000))) {
    if (
      common.has(t) ||
      /^\d+$/.test(t) ||
      (t.length < 3 &&
        !["hr", "ai", "ux", "ui", "rn", "c#", "qa", "it", "bi"].includes(t))
    )
      continue;
    frequencies.set(t, (frequencies.get(t) ?? 0) + 1);
  }
  const keywords = [...frequencies.keys()]
    .sort((a, b) => frequencies.get(b)! - frequencies.get(a)!)
    .slice(0, 20);
  return {
    matched: keywords.filter((t) => have.has(t)),
    missing: keywords.filter((t) => !have.has(t)),
    total: keywords.length,
  };
}
