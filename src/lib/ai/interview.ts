import { z } from "zod";
import type { CareerStory } from "@/lib/types/profile";

export const interviewTopics = {
  projects:
    "Which project did you lead or contribute to? Describe your part and what changed.",
  challenges:
    "What was a problem you faced, how did you handle it and what happened next?",
  responsibilities:
    "What were you personally responsible for, and who depended on that work?",
  dayInLife:
    "Walk me through a typical part of your day. When did it happen and what did you do?",
  description: "What was the purpose of your role and how did you contribute?",
} as const;
export type Topic = keyof typeof interviewTopics;
export const answerSchema = z.object({
  topic: z.enum([
    "projects",
    "challenges",
    "responsibilities",
    "dayInLife",
    "description",
  ]),
  answer: z.string().trim().min(12).max(4000),
});
export const draftSchema = z.object({
  title: z.string().max(160),
  detail: z.string().min(1).max(500),
  outcome: z.string().max(600),
  followUp: z.string().max(300),
});
export type InterviewDraft = z.infer<typeof draftSchema>;

export function checkDraft(source: string, draft: CareerStory) {
  const numbers = (s: string) =>
    s.match(/[$€£]?\d+(?:[.,]\d+)*(?:%|x|[kmb]\b)?/gi) ?? [];
  const stated = new Set(numbers(source));
  return numbers([draft.title, draft.detail, draft.outcome].join(" ")).every(
    (n) => stated.has(n),
  );
}
