import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const run = (...args) => execFileSync(process.argv[2], args, { encoding: "utf8" }).trim();
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const read = (file) => readFileSync(file, "utf8");
const base = git("rev-parse", "HEAD");
const lock = ".template-engine/lock.json";
const paths = JSON.parse(read(new URL("renovate.json", import.meta.url))).packageRules[0]
  .postUpgradeTasks.fileFilters;
const request = JSON.parse(read(lock));
assert.deepEqual(Object.keys(request.sources), ["repository"]);
assert.equal(git("status", "--porcelain"), "");
run("fetch");
run("check");
run("update");
const review = run("plan").split("\n").at(-1);
assert.match(review, /^review [a-f0-9]{64}$/);
run("apply", "--expect", review.slice(7));
run("check");

// A revision bump may refresh file digests, not change the graph or the output scope.
const next = JSON.parse(read(lock));
assert.deepEqual(Object.keys(next.sources), ["repository"]);
assert.deepEqual(request.sources.repository.source, next.sources.repository.source);
request.sources.repository.rev = next.sources.repository.rev;
const changed = git("diff", "--name-only", "HEAD");
assert.ok(!changed || changed.split("\n").every((path) => paths.includes(path)));
assert.equal(git("ls-files", "--others"), "");
const files = Object.fromEntries(paths.map((path) => [path, read(path)]));
const proposal = Buffer.from(JSON.stringify({ base, request, files })).toString("base64");
assert.ok(proposal.length < 64000, "Public template proposal exceeds the handoff limit");
console.log(`proposal=${proposal}`);
