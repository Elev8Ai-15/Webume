import { it, expect, vi, beforeEach } from "vitest";
import { example } from "@/app/example/sample";
import { comparePosting, professionalText } from "./ats-score";
import { checkDraft } from "./interview";
const f = vi.hoisted(() => ({
  auth: vi.fn(),
  reserve: vi.fn(),
  generate: vi.fn(),
  provider: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: f.auth }));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: async () => ({ id: "u1" }) } },
}));
vi.mock("@/lib/ai/provider", () => ({
  aiProvider: f.provider,
  modelSettings: () => ({}),
}));
vi.mock("@/lib/ai/usage", () => ({ reserveUsage: f.reserve }));
vi.mock("ai", () => ({
  jsonSchema: () => ({}),
  generateText: f.generate,
  Output: { object: () => ({}) },
}));
import { draftAnswer } from "@/lib/actions/interview.actions";
const answer = "I trained 38 people.";
const draft = {
  title: "Training",
  detail: answer,
  outcome: "",
  followUp: "What changed?",
};
beforeEach(() => {
  vi.resetAllMocks();
  f.auth.mockResolvedValue({ userId: "owner" });
  f.provider.mockReturnValue("Anthropic");
  f.reserve.mockResolvedValue(true);
  f.generate.mockResolvedValue({ output: draft });
});
it("sends just the selected answer, never the owner's saved profile", async () => {
  expect(await draftAnswer("projects", answer)).toEqual({
    success: true,
    data: draft,
  });
  expect(JSON.parse(f.generate.mock.calls[0][0].prompt)).toEqual({
    topic: "projects",
    answer,
  });
});
it("does not call a provider for unauthenticated, short, unconfigured or over-budget requests", async () => {
  f.auth.mockResolvedValueOnce({ userId: null });
  await draftAnswer("projects", answer);
  await draftAnswer("projects", "short");
  f.provider.mockReturnValueOnce(null);
  await draftAnswer("projects", answer);
  expect(f.reserve).not.toHaveBeenCalled();
  f.reserve.mockResolvedValueOnce(false);
  expect((await draftAnswer("projects", answer)).success).toBe(false);
  expect(f.generate).not.toHaveBeenCalled();
});
it("rejects introduced numeric claims in an AI story", async () => {
  expect(checkDraft(answer, { ...draft, title: "38% improvement" })).toBe(
    false,
  );
  f.generate.mockResolvedValue({
    output: { ...draft, outcome: "Saved $500." },
  });
  expect((await draftAnswer("projects", answer)).success).toBe(false);
});
it("compares actual posting terms, preserves C++ and avoids substring matches", () => {
  const text = professionalText(example) + " JavaScript C++";
  const r = comparePosting(text, "Hiring for Java C++ inventory remodel Java");
  expect(r.matched).toEqual(["c++", "inventory", "remodel"]);
  expect(r.missing).toContain("java");
  expect(comparePosting(text, "").total).toBe(0);
});
