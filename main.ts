// main.ts — hands this entry in.
//
// Run it from the repository root with Node 22:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It gathers game/ and screenshots/ beside this file into the output
// directory and asks the vendored dossier library to describe them in
// dossier.json, the summary the judge reads. When the grader runs it,
// MAKEFUN_OUTPUT_DIR is unset and /output is used instead. The output
// directory is cleared of any earlier game/ and screenshots/ first, so a
// stale file from a previous hand-in can never leak into this one.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

// This bounty's own caps, from competition.yaml: the dossier text stays
// under 160 KiB, at most four screenshots of 256 KiB, and game/ stays
// under 993 entries and 48 MiB with no path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function deliver(repoRoot: string, outDir: string): void {
  mkdirSync(outDir, { recursive: true });
  rmSync(join(outDir, "game"), { recursive: true, force: true });
  cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
  rmSync(join(outDir, "screenshots"), { recursive: true, force: true });
  if (existsSync(join(repoRoot, "screenshots"))) {
    cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), {
      recursive: true,
    });
  }
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  const gameFiles = readdirSync(join(outDir, "game"));
  console.log(
    `wordmeld-r2: handed in game/ (${gameFiles.length} files) + screenshots/ + dossier.json (${dossier.length} bytes)`
  );
}

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

try {
  deliver(repoRoot, outDir);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`wordmeld-r2: no dossier.json written: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
