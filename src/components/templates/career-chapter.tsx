import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Experience, CareerStory } from "@/lib/types/profile";
import { TestimonialsDisplay } from "@/components/portfolio/testimonials-display";
import { GalleryDisplay } from "@/components/portfolio/gallery-display";
import { MilestonesTimeline } from "@/components/portfolio/milestones-timeline";
import type { getCareerEvidence } from "@/lib/profile/career.service";

function StoryList({ items }: { items: CareerStory[] }) {
  return (
    <div className="space-y-5">
      {items.map((item, i) => (
        <div
          key={i}
          className="rounded-2xl border border-white/10 bg-card/60 p-5 sm:p-7"
        >
          <h3 className="text-2xl">{item.title}</h3>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-foreground/85">
            {item.detail}
          </p>
          {item.outcome && (
            <div className="mt-5 border-l-2 border-primary pl-4">
              <span className="portfolio-eyebrow">Outcome</span>
              <p className="mt-1 leading-relaxed">{item.outcome}</p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function CareerChapter({
  name,
  experience: e,
  backHref,
  evidence,
  chapters = [],
}: {
  name: string;
  experience: Experience;
  backHref: string;
  evidence: Awaited<ReturnType<typeof getCareerEvidence>>;
  chapters?: Experience[];
}) {
  const index = chapters.findIndex((c) => c.id === e.id);
  const next = index >= 0 ? chapters[index + 1] : null;
  const previous = index > 0 ? chapters[index - 1] : null;
  const { documents, media, milestones, testimonials } = evidence;
  const about = [
    e.companyInfo.location,
    e.companyInfo.industry,
    e.companyInfo.size,
  ]
    .filter(Boolean)
    .join(" · ");
  const sections = [
    {
      id: "responsibilities",
      label: "Responsibilities",
      show: e.responsibilities.length,
      body: (
        <ul className="list-outside list-disc space-y-3 pl-5 leading-relaxed marker:text-primary">
          {e.responsibilities.map((r, i) => (
            <li key={i} className="pl-1">
              {r}
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: "projects",
      label: "Projects",
      show: e.projects?.length,
      body: <StoryList items={e.projects ?? []} />,
    },
    {
      id: "achievements",
      label: "Achievements",
      show: e.metrics.length + milestones.length,
      body: (
        <div className="space-y-6">
          {e.metrics.length > 0 && (
            <dl className="grid grid-cols-2 gap-5 md:grid-cols-3">
              {e.metrics.map((m, i) => (
                <div
                  key={i}
                  className="flex min-w-0 flex-col-reverse justify-end gap-2"
                >
                  <dt className="text-sm leading-relaxed text-muted-foreground">
                    {m.label}
                  </dt>
                  <dd className="font-heading text-3xl sm:text-4xl">
                    {m.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <MilestonesTimeline
            milestones={milestones}
            heading="Milestones in this chapter"
          />
        </div>
      ),
    },
    {
      id: "challenges",
      label: "Challenges",
      show: e.challenges?.length,
      body: <StoryList items={e.challenges ?? []} />,
    },
    {
      id: "media",
      label: "Media & evidence",
      show: documents.length + media.length,
      body: (
        <div className="space-y-6">
          {documents.map((d) => (
            <a
              key={d.id}
              href={d.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="flex items-center justify-between gap-4 rounded-xl border border-white/10 p-5 hover:border-primary/60"
            >
              <div>
                <p className="font-medium">{d.title}</p>
                <p className="mt-1 text-sm capitalize text-muted-foreground">
                  {d.kind}
                  {d.year && ` · ${d.year}`}
                </p>
              </div>
              <ArrowUpRight
                className="size-5 shrink-0 text-primary"
                aria-label="Opens external document"
              />
            </a>
          ))}
          <GalleryDisplay media={media} accentColor="var(--primary)" />
        </div>
      ),
    },
    {
      id: "reviews",
      label: "Recommendations",
      show: testimonials.length,
      body: <TestimonialsDisplay testimonials={testimonials} />,
    },
    {
      id: "routine",
      label: "A day in the role",
      show: e.dayInLife.length,
      body: (
        <dl className="divide-y divide-white/10">
          {e.dayInLife.map((d, i) => (
            <div key={i} className="grid gap-2 py-4 sm:grid-cols-[7rem_1fr]">
              <dt className="text-sm font-semibold text-primary">{d.time}</dt>
              <dd className="leading-relaxed">{d.activity}</dd>
            </div>
          ))}
        </dl>
      ),
    },
  ].filter((s) => s.show);
  return (
    <article className="mx-auto max-w-6xl px-5 py-6 [overflow-wrap:anywhere] sm:px-10 sm:py-10">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden /> {name}’s
          portfolio
        </Link>
        <span className="font-heading text-2xl">
          Careerory<span className="text-primary">.</span>
        </span>
      </div>
      <header
        id="overview"
        className="portfolio-cover relative isolate scroll-mt-8 overflow-hidden rounded-3xl border border-white/10 p-6 sm:p-12"
      >
        <div className="tree-motif" aria-hidden>
          {[1, 2, 3, 4].map((i) => (
            <i key={i} />
          ))}
        </div>
        <div className="max-w-2xl">
          <p className="portfolio-eyebrow">
            Career chapter{" "}
            {index >= 0 ? String(index + 1).padStart(2, "0") : ""}{" "}
            {[e.startDate, e.endDate].some(Boolean) && " / "}
            {[e.startDate, e.endDate].filter(Boolean).join(" – ")}
          </p>
          <h1 className="mt-5 text-balance text-4xl leading-tight sm:text-6xl">
            {e.company}
          </h1>
          <p className="mt-4 text-xl text-foreground/90 sm:text-2xl">
            {e.role}
          </p>
          {about && (
            <p className="mt-2 text-sm text-muted-foreground">{about}</p>
          )}
          {e.description && (
            <p className="mt-7 whitespace-pre-line text-lg leading-relaxed text-foreground/90">
              {e.description}
            </p>
          )}
          {e.companyInfo.description && (
            <p className="mt-6 border-t border-white/10 pt-4 text-sm leading-relaxed text-muted-foreground">
              {e.companyInfo.description}
            </p>
          )}
        </div>
      </header>
      {sections.length > 0 && (
        <nav
          aria-label="Chapter contents"
          className="mt-6 flex flex-wrap gap-2"
        >
          {[{ id: "overview", label: "Overview" }, ...sections].map((s) => (
            <a
              href={`#${s.id}`}
              key={s.id}
              className="inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-sm hover:border-primary hover:text-primary"
            >
              {s.label}
            </a>
          ))}
        </nav>
      )}
      <div className="mt-8 divide-y divide-white/10">
        {sections.map((s) => (
          <section
            key={s.id}
            id={s.id}
            className="grid scroll-mt-3 gap-6 py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
          >
            <h2 className="text-3xl">{s.label}</h2>
            <div className="min-w-0">{s.body}</div>
          </section>
        ))}
      </div>
      <nav
        className="flex flex-wrap justify-between gap-5 border-t border-white/10 py-8 text-sm text-primary"
        aria-label="Other chapters"
      >
        {previous?.id && (
          <Link
            href={`${backHref}/career/${previous.id}`}
            className="inline-flex items-center gap-2"
          >
            <ArrowLeft size={16} /> {previous.company} · {previous.role}
          </Link>
        )}
        {next?.id && (
          <Link
            href={`${backHref}/career/${next.id}`}
            className="ml-auto inline-flex items-center gap-2"
          >
            {next.company} · {next.role} <ArrowRight size={16} />
          </Link>
        )}
      </nav>
    </article>
  );
}
