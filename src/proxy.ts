import { sampleOnly } from "@/lib/preview";
import {
  NextResponse,
  type NextRequest,
  type NextFetchEvent,
} from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/example",
  "/example/(.*)",
  "/example-checklist.txt",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/p/(.*)",
  "/recommend/(.*)",
  "/api/webhooks/clerk",
  "/api/stripe/webhook",
]);

const withClerk = clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!sampleOnly) return withClerk(request, event);
  const path = request.nextUrl.pathname;
  if (!["GET", "HEAD"].includes(request.method) || path.startsWith("/api/"))
    return new Response(
      "This preview only displays fictional sample content.",
      { status: 503 },
    );
  if (
    path === "/" ||
    path === "/example" ||
    path.startsWith("/example/") ||
    path === "/example-checklist.txt"
  )
    return NextResponse.next();
  return NextResponse.redirect(new URL("/example", request.url));
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
