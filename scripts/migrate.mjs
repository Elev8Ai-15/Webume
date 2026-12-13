import { execFileSync } from "node:child_process";

// A pull request may inherit production credentials. Never migrate that database
// during a preview build. Set a separate URL for an isolated preview database.
const preview = process.env.VERCEL_ENV === "preview";
if (!preview || process.env.PREVIEW_DATABASE_URL) {
  execFileSync("prisma", ["migrate", "deploy"], {
    stdio: "inherit",
    env: preview
      ? { ...process.env, DATABASE_URL: process.env.PREVIEW_DATABASE_URL }
      : process.env,
    shell: process.platform === "win32",
  });
} else {
  console.log(
    "Skipping preview migrations. Set PREVIEW_DATABASE_URL for a working database preview.",
  );
}
