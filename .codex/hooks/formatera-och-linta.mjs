// PostToolUse(apply_patch): formaterar och lintar filer som Codex just ändrade.
// Hooken är fail-open när indata inte går att tolka eller ett verktyg saknas.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

let repo;
try {
  repo = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: input?.cwd || process.cwd(),
    encoding: "utf8",
  }).trim();
} catch {
  process.exit(0);
}

const patch = String(input?.tool_input?.command ?? "");
const relativaFiler = new Set();
for (const match of patch.matchAll(
  /^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm,
)) {
  relativaFiler.add(match[1].trim());
}
for (const match of patch.matchAll(/^\*\*\* Move to: (.+)$/gm)) {
  relativaFiler.add(match[1].trim());
}

function bin(fran, paket, ...delar) {
  try {
    const req = createRequire(path.join(fran, "package.json"));
    return path.join(
      path.dirname(req.resolve(`${paket}/package.json`)),
      ...delar,
    );
  } catch {
    return null;
  }
}

const lintfel = [];
for (const rel of relativaFiler) {
  const abs = path.resolve(repo, rel);
  const kontrolleradRel = path.relative(repo, abs);
  if (
    kontrolleradRel.startsWith("..") ||
    path.isAbsolute(kontrolleradRel) ||
    !existsSync(abs) ||
    !statSync(abs).isFile() ||
    /(^|[\\/])(node_modules|generated|\.next)[\\/]/.test(kontrolleradRel)
  ) {
    continue;
  }

  const prettier = bin(repo, "prettier", "bin", "prettier.cjs");
  if (prettier) {
    try {
      execFileSync(
        process.execPath,
        [
          prettier,
          "--write",
          "--ignore-unknown",
          "--log-level",
          "warn",
          kontrolleradRel,
        ],
        { cwd: repo, stdio: "ignore" },
      );
    } catch {
      // Syntaxfel och okända format lämnas till de vanliga kontrollerna.
    }
  }

  if (!/\.(ts|tsx|mts|mjs)$/.test(abs)) continue;

  let dir = path.dirname(abs);
  while (!existsSync(path.join(dir, "eslint.config.mjs"))) {
    const upp = path.dirname(dir);
    if (upp === dir || path.relative(repo, upp).startsWith("..")) {
      dir = "";
      break;
    }
    dir = upp;
  }
  if (!dir) continue;

  const eslint = bin(dir, "eslint", "bin", "eslint.js");
  if (!eslint) continue;

  try {
    execFileSync(
      process.execPath,
      [eslint, path.relative(dir, abs), "--quiet", "--no-warn-ignored"],
      { cwd: dir, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" },
    );
  } catch (error) {
    if (error?.status === 1) {
      const ut = `${error.stdout ?? ""}${error.stderr ?? ""}`.trim();
      if (ut) lintfel.push(`ESLint hittade fel i ${kontrolleradRel}:\n\n${ut}`);
    }
  }
}

if (lintfel.length > 0) {
  console.error(lintfel.join("\n\n"));
  process.exit(2);
}

process.exit(0);
