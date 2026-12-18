import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";

// Read-only mounts from the trusted workflow, never scripts from Renovate's worktree.
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const { base, request, files } = read(new URL("proposal.json", import.meta.url));
const paths = [
  ".editorconfig",
  ".gitattributes",
  ".template-engine/state.json",
  ".template-engine/lock.json",
];
assert.equal(execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(), base);
assert.deepEqual(Object.keys(files).sort(), [...paths].sort());
assert.ok(lstatSync(".template-engine").isDirectory());
for (const path of paths) {
  const stat = lstatSync(path);
  assert.ok(stat.isFile() && stat.nlink === 1 && typeof files[path] === "string");
}
assert.deepEqual(read(".template-engine/lock.json"), request);
for (const path of paths) writeFileSync(path, files[path]);
