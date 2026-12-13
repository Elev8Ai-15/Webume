import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Images,
  Milestone,
  Quote,
  FileBadge,
} from "lucide-react";
import {
  assembleExperience,
  getProfileByClerkId,
} from "@/lib/profile/profile.service";
import { aiProvider } from "@/lib/ai/provider";
import { ExperienceEditor } from "../profile/edit/experience-editor";

export default async function CareerTreePage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const result = await getProfileByClerkId(userId);
  if (!result) redirect("/sign-in");
  const jobs = result.user.experiences.map(assembleExperience);
  return (
    <div className="space-y-8">
      <header className="workspace-feature relative isolate overflow-hidden px-6 py-9 sm:p-10">
        <div className="tree-motif" aria-hidden="true">
          {[1, 2, 3, 4].map((i) => (
            <i key={i} />
          ))}
        </div>
        <p className="portfolio-eyebrow">Career Tree</p>
        <h1 className="mt-3 max-w-xl text-4xl leading-tight sm:text-5xl">
          The story behind <br />
          each role<span className="text-primary">.</span>
        </h1>
        <p className="mt-4 max-w-lg leading-relaxed text-muted-foreground">
          Choose a chapter or start a new one. The career interviewer can turn a
          spoken or typed answer into a project, a challenge or a glimpse of
          your day.
        </p>
        <Link
          className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
          href={result.profileData ? "/profile" : "/profile/edit"}
        >
          {result.profileData
            ? "Preview your portfolio"
            : "Save your name and profile details to enable previews"}{" "}
          <ArrowUpRight size={16} />
        </Link>
      </header>
      <ExperienceEditor
        experiences={jobs}
        live={result.user.isPublic}
        provider={aiProvider()}
        preview={!!result.profileData}
      />
      <section>
        <h2 className="mb-4 text-2xl">Attach evidence to a chapter</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              label: "Work samples",
              href: "/profile/edit#evidence",
              icon: FileBadge,
            },
            { label: "Milestones", href: "/milestones", icon: Milestone },
            { label: "Photos", href: "/gallery", icon: Images },
            { label: "Recommendations", href: "/testimonials", icon: Quote },
          ].map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 rounded-xl border bg-card px-4 py-5 text-sm hover:border-primary/60"
            >
              <Icon className="size-5 text-primary" />
              {label}
              <ArrowUpRight className="ml-auto size-4" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
