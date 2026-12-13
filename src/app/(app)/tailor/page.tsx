import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { getUserByClerkId } from "@/lib/repositories/user.repository";
import { isPremiumUser } from "@/lib/stripe/plans";
import { aiProvider } from "@/lib/ai/provider";
import { TailorForm } from "./tailor-form";

import Link from "next/link";
import { db } from "@/lib/db";
import { savedDraftSchema } from "@/lib/schemas/application.schema";

export default async function TailorPage({
  searchParams,
}: {
  searchParams: Promise<{ draft?: string }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await getUserByClerkId(userId);
  if (!user) redirect("/sign-in");

  const premium = isPremiumUser(user.subscription);
  const hasProfile = !!user.profileData;
  const { draft } = await searchParams;
  const recent = premium
    ? await db.tailoredResume.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, jobTitle: true, company: true, createdAt: true },
      })
    : [];
  const saved =
    premium && typeof draft === "string" && draft
      ? await db.tailoredResume.findFirst({
          where: { userId: user.id, id: draft },
          select: { profileData: true, id: true },
        })
      : null;
  const parsed = savedDraftSchema.safeParse(saved?.profileData);
  const initial =
    saved && parsed.success ? { ...parsed.data, draftId: saved.id } : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          AI Resume Tailor
        </h1>
        <p className="text-muted-foreground">
          Prepare a resume, cover letter and interview questions for a specific
          job posting.
        </p>
      </div>
      <Separator />

      {!hasProfile ? (
        <p className="text-sm text-muted-foreground">
          <a href="/resume" className="text-primary hover:underline">
            Upload your resume
          </a>{" "}
          first to use the AI tailor.
        </p>
      ) : !premium ? (
        <div className="rounded-lg border border-border bg-card p-6 text-center">
          <p className="text-lg font-semibold">Pro Feature</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upgrade to Pro to use the AI Resume Tailor.
          </p>
          <a
            href="/pricing"
            className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            View Plans
          </a>
        </div>
      ) : (
        <>
          {recent.length > 0 && (
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer">
                Recent drafts ({recent.length})
              </summary>
              <ul className="mt-3 divide-y divide-white/10">
                {recent.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/tailor?draft=${d.id}`}
                      className="block py-3 text-sm text-primary"
                    >
                      {d.jobTitle} · {d.company} ·{" "}
                      {d.createdAt.toLocaleDateString("en-US")}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {draft && !initial && (
            <p role="alert">This saved draft is unavailable.</p>
          )}
          {aiProvider() ? (
            <p className="text-sm text-muted-foreground">
              Your work history and the posting go to {aiProvider()}. Careerory
              saves the result separately. Up to ten requests per 24 hours.
            </p>
          ) : (
            <p>AI drafting is currently unavailable.</p>
          )}
          <TailorForm
            key={initial?.draftId ?? "new"}
            initial={initial}
            enabled={!!aiProvider()}
          />
        </>
      )}
    </div>
  );
}
