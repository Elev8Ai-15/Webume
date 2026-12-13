"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { parseResumeWithAI, type ResumeSource } from "@/lib/ai/parse-resume";
import { aiProvider } from "@/lib/ai/provider";
import { reserveUsage } from "@/lib/ai/usage";
import { readWordBody } from "@/lib/profile/docx";
import {
  jobKey,
  reviewedSchema,
  type ReviewedImport,
} from "@/lib/profile/import";
import type { ActionState } from "@/lib/types/actions";
import type { ProfileData } from "@/lib/types/profile";

export async function uploadAndParseResume(
  formData: FormData,
): Promise<ActionState<{ profileData: ProfileData }>> {
  const { userId } = await auth();
  if (!userId) return { success: false, error: "Sign in to import a resume." };
  const user = await db.user.findUnique({
    where: { clerkId: userId },
    select: { id: true },
  });
  if (!user) return { success: false, error: "User not found." };
  const file = formData.get("resume");
  if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024)
    return {
      success: false,
      error: "Choose a PDF, DOCX or TXT file up to 4 MB.",
    };
  if (!aiProvider())
    return {
      success: false,
      error: "AI import is unavailable. You can build your profile by hand.",
    };
  try {
    let source: ResumeSource;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (
      file.type === "application/pdf" &&
      new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-"
    )
      source = { pdf: bytes };
    else if (file.type === "text/plain")
      source = {
        text: new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      };
    else if (/\.docx$/i.test(file.name)) source = { text: readWordBody(bytes) };
    else
      return { success: false, error: "Choose a valid PDF, DOCX or TXT file." };
    if (
      "text" in source &&
      (source.text.trim().length < 50 ||
        source.text.length > 80000 ||
        source.text.includes("\0"))
    )
      return {
        success: false,
        error: "Use a document with 50–80,000 characters of readable text.",
      };
    if (!(await reserveUsage(user.id, "import")))
      return {
        success: false,
        error:
          "Daily import limit reached. Try again tomorrow or edit by hand.",
      };
    // Only return the draft to the signed-in owner. Never publish or store the source.
    return {
      success: true,
      data: { profileData: await parseResumeWithAI(source) },
    };
  } catch {
    return {
      success: false,
      error:
        "Couldn’t read this resume. Try a text-based PDF, DOCX or TXT file.",
    };
  }
}

export async function applyReviewedImport(
  input: ReviewedImport,
): Promise<ActionState<{ added: number; skipped: number }>> {
  const { userId } = await auth();
  if (!userId)
    return { success: false, error: "Sign in to save your changes." };
  const parsed = reviewedSchema.safeParse(input);
  if (!parsed.success || JSON.stringify(parsed.data.profile).length > 180000)
    return {
      success: false,
      error:
        "Check that selected jobs have a title and company and fit the chapter field limits. You can deselect a role and add it by hand.",
    };
  const { profile, header, publish } = parsed.data;
  const { experience, ...details } = profile;
  if (
    (header && !details.basics.name.trim()) ||
    (!header && !experience.length)
  )
    return {
      success: false,
      error: "Enter a name for profile details or select a chapter.",
    };
  try {
    const result = await db.$transaction(
      async (tx) => {
        // Serialize imports for this account, including parallel submissions.
        await tx.$queryRaw`SELECT id FROM "User" WHERE "clerkId"=${userId} FOR UPDATE`;
        const user = await tx.user.findUnique({
          where: { clerkId: userId },
          select: {
            id: true,
            slug: true,
            profileData: true,
            isPublic: true,
            experiences: {
              select: {
                company: true,
                role: true,
                startDate: true,
                displayOrder: true,
              },
            },
          },
        });
        if (
          !user ||
          (!header && !user.profileData) ||
          (user.isPublic && !publish)
        )
          return null;
        const existing = new Set(user.experiences.map(jobKey));
        let displayOrder = user.experiences.reduce(
          (n, e) => Math.max(n, e.displayOrder + 1),
          0,
        );
        if (header)
          await tx.user.update({
            where: { id: user.id },
            data: { profileData: details },
          });
        let added = 0;
        for (const e of experience) {
          const key = jobKey(e);
          if (existing.has(key)) continue;
          existing.add(key);
          const { metrics, ...fields } = e;
          await tx.experience.create({
            data: {
              ...fields,
              userId: user.id,
              displayOrder: displayOrder++,
              metrics: { create: metrics },
            },
          });
          added++;
        }
        return { slug: user.slug, added };
      },
      { timeout: 15000 },
    );
    if (!result)
      return {
        success: false,
        error:
          "Check your current publishing status and profile details, then confirm again.",
      };
    for (const path of [
      "/dashboard",
      "/resume",
      "/profile",
      "/career-tree",
      "/settings",
      `/p/${result.slug}`,
    ])
      revalidatePath(path, "layout");
    return {
      success: true,
      data: { added: result.added, skipped: experience.length - result.added },
    };
  } catch {
    return {
      success: false,
      error: "Changes could not be saved. Please try again.",
    };
  }
}
