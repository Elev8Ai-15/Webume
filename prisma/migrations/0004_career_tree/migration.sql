-- Additive only. Older chapters have no project or challenge entries.
ALTER TABLE "Experience" ADD COLUMN "projects" JSONB, ADD COLUMN "challenges" JSONB;

-- One rolling window per owner and tool group. No prompts or transcripts.
CREATE TABLE "AiUsage" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "feature" TEXT NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "count" INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY ("userId", "feature")
);
