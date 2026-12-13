import { sampleOnly } from "./preview";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString =
    process.env.VERCEL_ENV === "preview"
      ? process.env.PREVIEW_DATABASE_URL
      : process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }
  // pg logs a loud SECURITY WARNING for sslmode=require (Neon default); verify-full is the same behavior, named.
  const adapter = new PrismaPg(
    connectionString.replace(/sslmode=require\b/, "sslmode=verify-full"),
  );
  return new PrismaClient({ adapter });
}

export const db = sampleOnly
  ? new Proxy({} as PrismaClient, {
      get() {
        throw Error("No database in sample-only preview");
      },
    })
  : (globalForPrisma.prisma ?? createPrismaClient());

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
