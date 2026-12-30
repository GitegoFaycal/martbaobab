// Runs database migrations (and the idempotent seed) using the resolved
// connection string. Used by the Vercel build so production never needs a
// manual `prisma migrate deploy`.
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import {
  applyDatabaseUrl,
  describeDatabaseUrl,
} from "../src/config/database-url.js";

const require = createRequire(import.meta.url);
const prismaCli = require.resolve("prisma/build/index.js");

const url = applyDatabaseUrl();

if (!url) {
  console.error("No database URL found. Skipping migrations.");
  process.exit(process.env.VERCEL ? 0 : 1);
}

console.log(`Applying migrations to ${describeDatabaseUrl(url)}`);

// "migrate status" succeeds only when every migration is applied. It takes no
// lock, so builds without database changes cannot be held up by a stuck one.
function isUpToDate() {
  try {
    execFileSync(process.execPath, [prismaCli, "migrate", "status"], { stdio: "inherit", env: process.env });
    return true;
  } catch {
    return false;
  }
}

// Two builds can overlap on Vercel and fight for Prisma's advisory lock
// (P1002); retry a few times before giving up.
function migrateDeploy() {
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
        stdio: "inherit",
        env: process.env,
      });
      return;
    } catch (error) {
      if (attempt === 5) throw error;
      console.log(`migrate deploy failed (attempt ${attempt}); retrying in 20s...`);
      execFileSync(process.execPath, ["-e", "setTimeout(() => {}, 20000)"]);
    }
  }
}

// Never publish code whose database changes were not applied: failing here
// keeps the previous deployment online.
try {
  if (!isUpToDate()) migrateDeploy();
} catch {
  console.error("Database migration failed; stopping the build.");
  process.exit(1);
}

try {
  execFileSync(process.execPath, ["prisma/seed.js"], {
    stdio: "inherit",
    env: process.env,
  });

  // Demo content only on request (SEED_DEMO=true); otherwise deployments
  // remove the demo shops. Local databases are left alone.
  if (process.env.SEED_DEMO === "true" || process.env.VERCEL) {
    const demo = process.env.SEED_DEMO === "true" ? [] : ["--remove-shops"];
    execFileSync(process.execPath, ["prisma/demo.js", ...demo], {
      stdio: "inherit",
      env: process.env,
    });
  }

  // Real shops entered by the LOCO team (idempotent, never overwrites edits).
  execFileSync(process.execPath, ["prisma/shops.js"], {
    stdio: "inherit",
    env: process.env,
  });

  // Coordinates from place centres for rows that have none (idempotent).
  execFileSync(process.execPath, ["prisma/geocode.js"], {
    stdio: "inherit",
    env: process.env,
  });

  // Nationwide showcase, only on request (SEED_VILLAGES=true); removed otherwise.
  const villages = process.env.SEED_VILLAGES === "true" ? [] : ["--remove"];
  execFileSync(process.execPath, ["prisma/villages.js", ...villages], {
    stdio: "inherit",
    env: process.env,
  });
} catch {
  // Seeds are optional content: on Vercel the API still goes live without them.
  console.error("Seeding failed; see the error above.");
  if (!process.env.VERCEL) process.exitCode = 1;
}

// Runs even when a seed failed, so showcase accounts are never left open.
execFileSync(process.execPath, ["prisma/secure-showcase.js"], {
  stdio: "inherit",
  env: process.env,
});
