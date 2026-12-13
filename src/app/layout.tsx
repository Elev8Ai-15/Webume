import type { Metadata } from "next";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/manrope";
import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { sampleOnly } from "@/lib/preview";
import "./globals.css";

export const metadata: Metadata = {
  title: "Careerory — The last resume you'll ever make",
  description:
    "Never rebuild your resume again. Build your career profile once, update it forever, and share it as a link.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const page = (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground antialiased">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
  if (sampleOnly) return page;
  return (
    <ClerkProvider
      appearance={{ theme: dark }}
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
    >
      {page}
    </ClerkProvider>
  );
}
