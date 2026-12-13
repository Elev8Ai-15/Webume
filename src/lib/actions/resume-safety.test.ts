import { beforeEach, expect, it, vi } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { example } from "@/app/example/sample";
import { readWordBody } from "@/lib/profile/docx";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUser: vi.fn(),
  updateMany: vi.fn(),
  parse: vi.fn(),
  put: vi.fn(),
  transaction: vi.fn(),
  revalidate: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.findUser, updateMany: mocks.updateMany },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/ai/parse-resume", () => ({ parseResumeWithAI: mocks.parse }));
vi.mock("@/lib/ai/provider", () => ({ aiProvider: () => "Anthropic" }));
vi.mock("@vercel/blob", () => ({ put: mocks.put }));
import { uploadAndParseResume, applyReviewedImport } from "./resume.actions";
const user = {
  id: "u1",
  slug: "example",
  profileData: { basics: {} },
  isPublic: false,
  experiences: [],
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ userId: "c1" });
  mocks.findUser.mockResolvedValue(user);
  mocks.parse.mockResolvedValue(example);
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation((fn) =>
    fn({
      $queryRaw: vi.fn(),
      user: { findUnique: mocks.findUser, update: mocks.update },
      experience: { create: mocks.create },
    }),
  );
});
function input() {
  const data = new FormData();
  data.set(
    "resume",
    new File(
      ["Career experience and skills supplied by the owner. ".repeat(3)],
      "resume.txt",
      { type: "text/plain" },
    ),
  );
  return data;
}
it("previews a resume without publishing the original or writing any career data", async () => {
  const result = await uploadAndParseResume(input());
  expect(result).toEqual({ success: true, data: { profileData: example } });
  expect(mocks.transaction).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
  expect(mocks.revalidate).not.toHaveBeenCalled();
});
it("requires an explicit choice before replacing an existing header", async () => {
  const result = await applyReviewedImport({
    profile: example,
    publish: false,
  } as never);
  expect(result.success).toBe(false);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("does not apply selected changes to a live profile without consent", async () => {
  mocks.findUser.mockResolvedValue({ ...user, isPublic: true });
  expect(
    (
      await applyReviewedImport({
        profile: example,
        header: true,
        publish: false,
      })
    ).success,
  ).toBe(false);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});
it("keeps original rows and linked evidence on a duplicate import", async () => {
  mocks.findUser.mockResolvedValue({
    ...user,
    experiences: [
      {
        ...example.experience[0],
        company: " BAYLINE  Market ",
        displayOrder: 2,
      },
    ],
  });
  const r = await applyReviewedImport({
    profile: example,
    header: false,
    publish: false,
  });
  expect(r).toEqual({ success: true, data: { added: 0, skipped: 1 } });
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.update).not.toHaveBeenCalled();
});
it("appends selected chapters once and ignores client-supplied ids", async () => {
  expect(
    await applyReviewedImport({
      profile: {
        ...example,
        experience: [...example.experience, ...example.experience],
      },
      header: true,
      publish: false,
    }),
  ).toEqual({ success: true, data: { added: 1, skipped: 1 } });
  const data = mocks.create.mock.calls[0][0].data;
  expect(data.userId).toBe(user.id);
  expect(data.id).toBeUndefined();
  expect(data.projects).toEqual(example.experience[0].projects);
  expect(mocks.update.mock.calls[0][0].data.rawText).toBeUndefined();
  expect(mocks.revalidate).toHaveBeenCalledWith("/p/example", "layout");
});
it("rejects malformed and oversized files before AI or quota writes", async () => {
  for (const file of [
    "not a file",
    new File([new Uint8Array(4194305)], "large.pdf", {
      type: "application/pdf",
    }),
    new File(["bad"], "resume.pdf", { type: "application/pdf" }),
  ]) {
    const data = input();
    data.set("resume", file);
    expect((await uploadAndParseResume(data)).success).toBe(false);
  }
  expect(mocks.parse).not.toHaveBeenCalled();
  expect(mocks.updateMany).not.toHaveBeenCalled();
});
it("enforces the import quota with conditional writes and allows a reset", async () => {
  mocks.updateMany.mockResolvedValue({ count: 0 });
  expect((await uploadAndParseResume(input())).success).toBe(false);
  expect(mocks.parse).not.toHaveBeenCalled();
  expect(mocks.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: "u1", parseCount: { lt: 5 } } }),
  );
  mocks.updateMany.mockResolvedValueOnce({ count: 1 });
  expect((await uploadAndParseResume(input())).success).toBe(true);
  expect(mocks.updateMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ parseCount: 1 }),
    }),
  );
});
it("reads DOCX paragraphs and inline runs without attachments", () => {
  const bytes = zipSync({
    "word/document.xml": strToU8(
      '<w:document xmlns:w="word"><w:p><w:t>Sales &amp; </w:t><w:t>Training</w:t></w:p><w:p><w:t>Manager</w:t></w:p></w:document>',
    ),
    "word/private": strToU8("private"),
  });
  expect(readWordBody(bytes)).toBe("Sales & Training\nManager");
});
it("rejects archives without a Word body, DTDs and excessive expansion", () => {
  expect(() => readWordBody(zipSync({}))).toThrow();
  for (const xml of ["<!DOCTYPE foo><foo/>", "A".repeat(3000001)])
    expect(() =>
      readWordBody(zipSync({ "word/document.xml": strToU8(xml) })),
    ).toThrow();
});
