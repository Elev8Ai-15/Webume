import { sampleOnly } from "@/lib/preview";
import Link from "next/link";
import { TemplateRenderer } from "@/components/templates/template-renderer";
import { TestimonialsDisplay } from "@/components/portfolio/testimonials-display";
import { example, sampleEvidence } from "./sample";

export default function ExamplePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-10">
      <TemplateRenderer
        profileData={example}
        templateId="executive"
        profileHref="/example"
      />
      <TestimonialsDisplay testimonials={sampleEvidence.testimonials} />
      {sampleOnly ? (
        <Link className="block py-6 text-center text-primary" href="/">
          Back to Careerory
        </Link>
      ) : (
        <Link
          href="/sign-up"
          className="block py-6 text-center text-primary underline"
        >
          Create your own free portfolio
        </Link>
      )}
    </div>
  );
}
