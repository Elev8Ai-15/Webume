import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/db";
import {
  assembleExperience,
  experiencesInclude,
} from "@/lib/profile/profile.service";

// A portable copy of the owner's work. Exclude payment, identity, invitation
// tokens, reviewer contact addresses, and third-party authentication metadata.
export async function GET() {
  const { userId } = await auth();
  if (!userId) return new Response(null, { status: 401 });
  const user = await db.user.findUnique({
    where: { clerkId: userId },
    select: {
      slug: true,
      isPublic: true,
      profilePhoto: true,
      profileData: true,
      ...experiencesInclude,
      activities: { omit: { userId: true } },
      mediaAssets: { omit: { userId: true } },
      documents: { omit: { userId: true } },
      tailoredResumes: { omit: { userId: true } },
      testimonialsRcvd: {
        where: { body: { not: "" } },
        select: {
          issuerName: true,
          experienceId: true,
          relationship: true,
          sharedCompany: true,
          body: true,
          status: true,
        },
      },
    },
  });
  if (!user) return new Response(null, { status: 404 });
  return Response.json(
    { ...user, experiences: user.experiences.map(assembleExperience) },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition":
          'attachment; filename="careerory-portfolio.json"',
      },
    },
  );
}
