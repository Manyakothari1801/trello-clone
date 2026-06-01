import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is not set.");
}

declare global {
  // eslint-disable-next-line vars-on-top, no-var
  var prisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

// TEMP LOG: print the DB host and DB name (do NOT print password)
try {
  const dbUrl: string = databaseUrl as string;
  // Remove scheme if present
  const afterScheme: string = dbUrl.includes("://") ? (dbUrl.split("://")[1] ?? "") : dbUrl;
  // The host portion starts after the last '@' (credentials may contain '@')
  const atIdx: number = afterScheme.lastIndexOf("@");
  const hostAndPath: string = atIdx !== -1 ? afterScheme.slice(atIdx + 1) : afterScheme;
  const [hostPort = "", ...pathParts] = hostAndPath.split("/");
  const host: string = hostPort.split(":")[0] || "";
  const dbName: string = pathParts.join("/") || "";
  console.log("[prisma] connected to db host:", host || "(unknown)", ", db name:", dbName || "(unknown)");
} catch (err) {
  console.error("[prisma] failed to parse DATABASE_URL for debug:", err);
}
