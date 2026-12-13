"use client";
import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { FileUp } from "lucide-react";
import {
  uploadAndParseResume,
  applyReviewedImport,
} from "@/lib/actions/resume.actions";
import { jobKey } from "@/lib/profile/import";
import { Button } from "@/components/ui/button";
import type { ProfileData } from "@/lib/types/profile";

export function UploadForm({
  provider,
  hasProfile,
  live,
  known,
}: {
  provider: string;
  hasProfile: boolean;
  live: boolean;
  known: string[];
}) {
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => uploadAndParseResume(fd),
    null,
  );
  if (state?.success)
    return (
      <Review
        draft={state.data.profileData}
        hasProfile={hasProfile}
        live={live}
        known={known}
      />
    );
  return (
    <form action={action} className="workspace-feature space-y-5 p-6 sm:p-9">
      <FileUp className="size-8 text-primary" aria-hidden />
      <label htmlFor="source" className="block font-heading text-2xl">
        Choose a PDF, DOCX or TXT resume
      </label>
      <input
        id="source"
        name="resume"
        type="file"
        accept=".pdf,.docx,.txt"
        required
        className="w-full text-sm file:mr-4 file:rounded-lg file:bg-secondary file:px-4 file:py-3"
        onChange={(e) => {
          const el = e.currentTarget;
          el.setCustomValidity(
            (el.files?.[0]?.size ?? 0) > 4194304
              ? "Select a file up to 4 MB."
              : "",
          );
          el.reportValidity();
        }}
      />
      <p className="text-sm leading-relaxed text-muted-foreground">
        Up to 4 MB. We send your PDF or extracted text to {provider} for
        processing. Word imports read the document body only. Careerory does not
        save the original file. Five attempts per 24 hours.
      </p>
      <Button disabled={pending} type="submit">
        {pending ? "Reading your resume…" : "Preview import"}
      </Button>
      {state && !state.success && <p role="alert">{state.error}</p>}
    </form>
  );
}

function Review({
  draft,
  hasProfile,
  live,
  known,
}: {
  draft: ProfileData;
  hasProfile: boolean;
  live: boolean;
  known: string[];
}) {
  const [pending, start] = useTransition();
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof applyReviewedImport>>>();
  const [include, setInclude] = useState(!hasProfile);
  const [publish, setPublish] = useState(false);
  const [name, setName] = useState(draft.basics.name);
  const [selected, setSelected] = useState(() =>
    draft.experience.map(
      (e) => !!e.company && !!e.role && !known.includes(jobKey(e)),
    ),
  );
  const { basics, education, certifications, skills, achievements } = draft;
  if (result?.success)
    return (
      <div role="status" className="workspace-feature space-y-4 p-6">
        <h2 className="text-2xl">Import reviewed</h2>
        <p>
          Added {result.data.added} chapters. Skipped {result.data.skipped}{" "}
          duplicates.{" "}
          {include ? "Profile details updated." : "Profile details kept."}
        </p>
        <Link
          className="inline-block text-primary underline"
          href="/profile/edit"
        >
          Review your profile
        </Link>
      </div>
    );
  return (
    <fieldset disabled={pending} className="space-y-5 text-sm leading-relaxed">
      <legend className="mb-4 font-heading text-3xl">Check your draft</legend>
      <p>
        AI can make mistakes. Check dates, numbers and contact details. Existing
        roles with the same company, title and start date are skipped.
      </p>
      <section className="space-y-3 rounded-2xl border bg-card p-5">
        <label className="flex gap-3 font-semibold">
          <input
            type="checkbox"
            checked={include}
            disabled={!hasProfile}
            onChange={(e) => setInclude(e.target.checked)}
          />
          {hasProfile
            ? "Replace my profile details and qualifications"
            : "Use these profile details and qualifications"}
        </label>
        <label className="block">
          Profile name
          <input
            className="ml-2 max-w-full rounded-md border bg-background p-2"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!include}
          />
        </label>
        <p>
          {[basics.title, basics.tagline, basics.summary]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p className="break-words">
          {[
            basics.email,
            basics.phone,
            basics.location,
            basics.website,
            basics.linkedin,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <p>{[...skills, ...certifications].join(" · ")}</p>
        {education.map((e, i) => (
          <p key={i}>{[e.degree, e.school, e.year, e.details].join(" ")}</p>
        ))}
        {achievements.map((e, i) => (
          <p key={i}>
            {e.title} {e.description}
          </p>
        ))}
      </section>
      {draft.experience.map((e, i) => (
        <section key={i} className="space-y-2 rounded-2xl border bg-card p-5">
          <label className="flex gap-3 font-semibold">
            <input
              type="checkbox"
              checked={selected[i]}
              disabled={known.includes(jobKey(e)) || !e.role || !e.company}
              onChange={(event) =>
                setSelected(
                  selected.map((v, j) => (i === j ? event.target.checked : v)),
                )
              }
            />
            {e.role} · {e.company}{" "}
            {known.includes(jobKey(e)) ? "(already saved)" : ""}
          </label>
          <p className="text-muted-foreground">
            {[e.startDate, e.endDate, ...Object.values(e.companyInfo)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <p>{e.description}</p>
          <ul className="list-inside list-disc">
            {[
              ...e.responsibilities,
              ...e.metrics.map((m) => m.value + " " + m.label),
              ...(e.projects ?? []).map((p) =>
                [p.title, p.detail, p.outcome].join(" "),
              ),
              ...(e.challenges ?? []).map((p) =>
                [p.title, p.detail, p.outcome].join(" "),
              ),
              ...e.dayInLife.map((d) => d.time + " " + d.activity),
            ].map((v, j) => (
              <li key={j}>{v}</li>
            ))}
          </ul>
        </section>
      ))}
      {live && (
        <label className="flex gap-3">
          <input
            type="checkbox"
            checked={publish}
            onChange={(e) => setPublish(e.target.checked)}
          />
          I understand the selected details, including any contact information,
          will appear immediately on my public profile.
        </label>
      )}
      {result && !result.success && <p role="alert">{result.error}</p>}
      <div className="flex flex-wrap gap-4">
        <Button
          disabled={
            pending ||
            (live && !publish) ||
            (!include && !selected.some(Boolean)) ||
            (include && !name.trim())
          }
          onClick={() =>
            start(async () =>
              setResult(
                await applyReviewedImport({
                  header: include,
                  publish,
                  profile: {
                    ...draft,
                    basics: { ...basics, name },
                    experience: draft.experience.filter((_, i) => selected[i]),
                  },
                }),
              ),
            )
          }
        >
          {pending ? "Saving…" : "Save selection"}
        </Button>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => window.location.reload()}
        >
          Discard draft
        </Button>
      </div>
    </fieldset>
  );
}
