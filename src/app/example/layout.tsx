import Link from "next/link";
export const metadata = {
  title: "Example career portfolio | Careerory",
  robots: { index: false, follow: false },
};
export default function ExampleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <aside className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-b border-primary/20 bg-primary/10 px-5 py-3 text-sm">
        <span>Fictional portfolio · Sample content</span>
        <Link href="/" className="text-primary underline">
          Back to Careerory
        </Link>
      </aside>
      <main>{children}</main>
    </>
  );
}
