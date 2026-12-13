"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { ActionState } from "@/lib/types/actions";

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/;
const RESERVED_SLUGS = new Set([
  "api",
  "p",
  "sign-in",
  "sign-up",
  "dashboard",
  "settings",
  "admin",
  "pricing",
  "resume",
  "profile",
  "tailor",
  "ats",
  "gallery",
  "activity",
]);

export async function updateSlug(newSlug: string): Promise<ActionState> {
  const { userId } = await auth();
  if (!userId) return { success: false, error: "Not authenticated" };

  if (typeof newSlug !== "string")
    return { success: false, error: "Invalid public URL" };
  const slug = newSlug.trim().toLowerCase();

  if (!SLUG_PATTERN.test(slug)) {
    return {
      success: false,
      error:
        "Slug must be 3-40 characters: lowercase letters, numbers, and hyphens (no leading/trailing hyphen).",
    };
  }

  if (RESERVED_SLUGS.has(slug)) {
    return { success: false, error: "That slug is reserved. Try another." };
  }

  const user = await db.user.findUnique({ where: { clerkId: userId } });
  if (!user) return { success: false, error: "User not found" };

  if (user.slug === slug) return { success: true, data: undefined };

  const taken = await db.user.findUnique({ where: { slug } });
  if (taken) {
    return { success: false, error: "That slug is already taken." };
  }

  const oldSlug = user.slug;
  try {
    await db.user.update({ where: { clerkId: userId }, data: { slug } });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "That slug was just taken. Please choose another.",
      };
    }
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  if (oldSlug) revalidatePath(`/p/${oldSlug}`);
  revalidatePath(`/p/${slug}`);

  return { success: true, data: undefined };
}

// Portfolio content only. Preserve identity, billing and usage windows.
export async function clearPortfolio(
  confirmation: string,
): Promise<ActionState> {
  const { userId } = await auth();
  if (!userId || confirmation !== "DELETE MY PORTFOLIO")
    return { success: false, error: "Type the confirmation exactly." };
  try {
    const user = await db.user.findUnique({
      where: { clerkId: userId },
      select: { id: true, slug: true },
    });
    if (!user) return { success: false, error: "Account unavailable." };
    const where = { userId: user.id };
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          isPublic: false,
          profileData: Prisma.DbNull,
          rawText: null,
          resumeUrl: null,
          profilePhoto: null,
          profileViews: 0,
          lastViewedAt: null,
        },
      });
      await tx.document.deleteMany({ where });
      await tx.mediaAsset.deleteMany({ where });
      await tx.careerActivity.deleteMany({ where });
      await tx.testimonial.deleteMany({ where: { recipientId: user.id } });
      await tx.tailoredResume.deleteMany({ where });
      await tx.experience.deleteMany({ where });
    });
    revalidatePath("/", "layout");
    return { success: true, data: undefined };
  } catch {
    return {
      success: false,
      error: "Couldn’t clear your portfolio. Please try again.",
    };
  }
}
