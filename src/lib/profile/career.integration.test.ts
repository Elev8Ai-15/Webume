import { afterAll, beforeAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { example } from "@/app/example/sample";
import { renderAtsResume } from "@/lib/export/ats-resume";

const fixture = vi.hoisted(() => ({
  clerkId: "",
  client: null as PrismaClient | null,
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: fixture.clerkId }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/db", () => ({
  get db() {
    return fixture.client;
  },
}));
vi.mock("@/lib/ai/provider", () => ({ aiProvider: () => null }));
vi.mock("@/lib/ai/parse-resume", () => ({ parseResumeWithAI: vi.fn() }));
import { applyReviewedImport } from "@/lib/actions/resume.actions";
import { reserveUsage } from "@/lib/ai/usage";
import { getProfileByClerkId } from "./profile.service";

const url = process.env.CAREERORY_TEST_DATABASE_URL;
describe.skipIf(!url)("migrated local PostgreSQL", () => {
  let db: PrismaClient;
  let id: string;
  beforeAll(async () => {
    if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname))
      throw Error("Use an isolated local PostgreSQL database");
    db = fixture.client = new PrismaClient({ adapter: new PrismaPg(url) });
    fixture.clerkId = "fixture-" + randomUUID();
    const user = await db.user.create({
      data: {
        clerkId: fixture.clerkId,
        slug: fixture.clerkId,
        email: fixture.clerkId + "@example.test",
        name: "Test",
      },
    });
    id = user.id;
  });
  afterAll(async () => {
    if (id)
      await db.user.deleteMany({ where: { id, clerkId: fixture.clerkId } });
    await db?.$disconnect();
  });
  it("accepts no more than five simultaneous import and interview attempts each", async () => {
    for (const group of ["import", "interview"] as const) {
      const results = await Promise.all(
        Array.from({ length: 12 }, () => reserveUsage(id, group)),
      );
      expect(results.filter(Boolean)).toHaveLength(5);
    }
  }, 15000);
  it("keeps chapter and linked evidence intact through a second reviewed import", async () => {
    const input = { profile: example, header: true, publish: false };
    expect(await applyReviewedImport(input)).toEqual({
      success: true,
      data: { added: 1, skipped: 0 },
    });
    const job = await db.experience.findFirstOrThrow({ where: { userId: id } });
    await db.document.create({
      data: {
        experienceId: job.id,
        userId: id,
        title: "Example",
        kind: "project",
        url: "https://example.org",
      },
    });
    const again = await applyReviewedImport(input);
    expect(again).toEqual({ success: true, data: { added: 0, skipped: 1 } });
    expect(
      await db.document.count({ where: { userId: id, experienceId: job.id } }),
    ).toBe(1);
    const p = await getProfileByClerkId(fixture.clerkId);
    expect(p?.profileData?.experience[0].projects).toEqual(
      example.experience[0].projects,
    );
    expect(p?.profileData?.experience[0].challenges).toEqual(
      example.experience[0].challenges,
    );
    expect(p?.user.isPublic).toBe(false);
  });
});
it("renders the expanded sample as a PDF", async () => {
  const pdf = await renderAtsResume(example);
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.length).toBeGreaterThan(1000);
});
