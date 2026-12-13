import { beforeEach, it, expect, vi } from "vitest";
import { example } from "@/app/example/sample";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  profile: vi.fn(),
  draft: vi.fn(),
  render: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/lib/profile/profile.service", () => ({
  getProfileByClerkId: mocks.profile,
}));
vi.mock("@/lib/db", () => ({
  db: { tailoredResume: { findFirst: mocks.draft } },
}));
vi.mock("@/lib/export/ats-resume", () => ({ renderAtsResume: mocks.render }));
import { GET } from "./route";
const input = new Request("https://example.test/api/export/ats?draft=selected");
const owner = {
  user: { id: "account", subscription: { planId: "pro", status: "active" } },
  profileData: example,
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ userId: "owner" });
  mocks.profile.mockResolvedValue(owner);
  mocks.render.mockResolvedValue(new TextEncoder().encode("%PDF-1.7"));
});
it("checks the paid plan before looking up drafts", async () => {
  mocks.profile.mockResolvedValue({
    ...owner,
    user: { id: "account", subscription: null },
  });
  expect((await GET(input)).status).toBe(402);
  expect(mocks.draft).not.toHaveBeenCalled();
});
it("limits PDF exports to the signed-in owner and never substitutes the master for a missing draft", async () => {
  mocks.draft.mockResolvedValue(null);
  expect((await GET(input)).status).toBe(404);
  expect(mocks.draft).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: "selected", userId: "account" } }),
  );
  expect(mocks.render).not.toHaveBeenCalled();
});
it("exports saved legacy drafts with their specific highlights and no caching", async () => {
  mocks.draft.mockResolvedValue({
    profileData: {
      tailoredProfile: {
        ...example,
        experience: [
          { ...example.experience[0], highlights: ["Role-specific text"] },
        ],
      },
      matchAnalysis: { overallScore: 65, matchedKeywords: [] },
    },
  });
  const res = await GET(input);
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(mocks.render.mock.calls[0][0].experience[0].responsibilities).toEqual([
    "Role-specific text",
  ]);
});
