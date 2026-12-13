// A Vercel preview without its own database is a read-only walkthrough.
export const sampleOnly =
  process.env.VERCEL_ENV === "preview" && !process.env.PREVIEW_DATABASE_URL;
