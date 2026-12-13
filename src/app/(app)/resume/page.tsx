import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getProfileByClerkId } from "@/lib/profile/profile.service";
import { aiProvider } from "@/lib/ai/provider";
import { jobKey } from "@/lib/profile/import";
import { UploadForm } from "./upload-form";

export default async function ResumePage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");
  const result = await getProfileByClerkId(userId);
  const provider = aiProvider();
  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <header>
        <p className="portfolio-eyebrow">Resume import</p>
        <h1 className="mt-3 text-4xl">Bring your work with you.</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Review the details before saving. Your current chapters and their
          attached evidence stay in place.
        </p>
      </header>
      {provider ? (
        <UploadForm
          provider={provider}
          hasProfile={!!result?.profileData}
          live={!!result?.user.isPublic}
          known={result?.user.experiences.map(jobKey) ?? []}
        />
      ) : (
        <p>AI import is unavailable.</p>
      )}
      <Link href="/profile/edit" className="text-primary underline">
        Edit by hand
      </Link>
    </div>
  );
}
