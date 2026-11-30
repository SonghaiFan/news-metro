import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const compilerPath = path.join(process.cwd(), "node_modules", ".bin", "tsc");
const result = spawnSync(compilerPath, [
  "--noEmit",
  "--pretty",
  "false",
  "-p",
  "tsconfig.legacy-check.json",
], { encoding: "utf8" });

if (result.error) throw result.error;

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
const referenceError = /error TS(?:2304|2448|2454|2552|18004):/;
const referenceDiagnostics = output.split("\n").filter((line) => referenceError.test(line));

if (referenceDiagnostics.length) {
  process.stderr.write(`${referenceDiagnostics.join("\n")}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write("Legacy JavaScript reference check passed.\n");
}
