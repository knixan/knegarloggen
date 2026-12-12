// PreToolUse(Bash): stoppar `git commit` och `git push` från Codex.
// Användaren committar själv (se AGENTS.md § Git). Exit 2 blockerar verktyget.
import { readFileSync } from "node:fs";

let command = "";
try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  command = String(input?.tool_input?.command ?? "");
} catch {
  process.exit(0);
}

const blockerat =
  /(^|[;&|(]\s*|\s)git(\s+-[^\s]+(\s+[^\s-][^\s]*)?)*\s+(commit|push)\b/;

if (blockerat.test(command)) {
  console.error(
    [
      "Stoppat: agenter får inte committa eller pusha i det här repot (AGENTS.md § Git).",
      "Skriv i stället ett commit-meddelande till användaren, som committar själv.",
    ].join("\n"),
  );
  process.exit(2);
}

process.exit(0);
