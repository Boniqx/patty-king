import { build } from "esbuild";
import { cp, mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";

// Build in a fresh folder so stale Next chunks and local data never enter the zip.
const target = ".lambda";
const temp = join(".next", "lambda-" + process.pid);
await mkdir(temp, { recursive: true });
await build({
  entryPoints: ["server/lambda.ts"],
  platform: "node",
  format: "cjs",
  target: "node22",
  bundle: true,
  external: ["pg-native"],
  outfile: join(temp, "index.js"),
  minify: true,
});
await cp("out", join(temp, "out"), { recursive: true });
await rm(target, { recursive: true, force: true });
await rename(temp, target);
console.log("Prepared .lambda/ for the SAM template.");
