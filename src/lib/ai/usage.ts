import { db } from "@/lib/db";

export const limits = { import: 5, interview: 5, applications: 10 } as const;
const windowMs = 86_400_000;

// Conditional writes recheck the predicate while holding the row lock.
// Continue honoring existing import windows when upgrading.
export async function reserveUsage(
  userId: string,
  feature: keyof typeof limits,
) {
  const cap = limits[feature];
  const now = new Date();
  const cutoff = new Date(now.getTime() - windowMs);
  if (feature === "import") {
    const reset = await db.user.updateMany({
      where: { id: userId, parseWindowStart: { lte: cutoff } },
      data: { parseCount: 1, parseWindowStart: now },
    });
    if (reset.count) return true;
    const slot = await db.user.updateMany({
      where: { id: userId, parseCount: { lt: cap } },
      data: { parseCount: { increment: 1 } },
    });
    return slot.count === 1;
  }
  const changed = await db.$executeRaw`
    INSERT INTO "AiUsage" ("userId", "feature", "windowStart", "count")
    VALUES (${userId}, ${feature}, ${now}, 1)
    ON CONFLICT ("userId", "feature") DO UPDATE SET
      "count" = CASE WHEN "AiUsage"."windowStart" <= ${cutoff} THEN 1 ELSE "AiUsage"."count" + 1 END,
      "windowStart" = CASE WHEN "AiUsage"."windowStart" <= ${cutoff} THEN ${now} ELSE "AiUsage"."windowStart" END
    WHERE "AiUsage"."windowStart" <= ${cutoff} OR "AiUsage"."count" < ${cap}`;
  return changed === 1;
}
