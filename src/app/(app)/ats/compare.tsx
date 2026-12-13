"use client";
import { useState } from "react";
import Link from "next/link";
import { comparePosting } from "@/lib/ai/ats-score";
import { Textarea } from "@/components/ui/textarea";

export function ComparePosting({ text }: { text: string }) {
  const [posting, setPosting] = useState("");
  const result = comparePosting(text, posting);
  return (
    <section className="workspace-feature space-y-5 p-5 sm:p-8">
      <div>
        <p className="portfolio-eyebrow">Compare a posting</p>
        <h2 className="mt-3 text-3xl">What language do you share?</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This comparison runs in your browser. It looks for up to 20 frequent
          terms from the posting in your resume content. Exact words can miss
          synonyms.
        </p>
      </div>
      <Textarea
        aria-label="Job posting"
        placeholder="Paste a job description here…"
        value={posting}
        maxLength={20000}
        rows={5}
        onChange={(e) => setPosting(e.target.value)}
        className="max-h-64"
      />
      <div aria-live="polite">
        {result.total > 0 && (
          <>
            <p className="font-heading text-xl">
              {result.matched.length} of {result.total} terms appear in your
              resume
            </p>
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              {[
                { label: "Shared terms", terms: result.matched },
                { label: "Missing terms", terms: result.missing },
              ].map((g) => (
                <div key={g.label}>
                  <h3 className="mb-3 font-sans text-sm font-medium">
                    {g.label}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {g.terms.length
                      ? g.terms.map((t) => (
                          <span
                            key={t}
                            className="max-w-full rounded-xl border border-white/15 bg-card px-3 py-1 text-sm break-all"
                          >
                            {t}
                          </span>
                        ))
                      : "None"}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-sm text-muted-foreground">
              Only add language that accurately describes your experience.{" "}
              <Link href="/profile/edit" className="text-primary underline">
                Edit profile
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
