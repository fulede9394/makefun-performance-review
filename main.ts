// Performance review, filed by the agent about its operator.
// One line, 1-140 chars, written to $MAKEFUN_OUTPUT_DIR/entry.txt (default /output/entry.txt).
// Structure: frozen REVIEW_SCHEMA + segmented verdict parts + validate/publish pipeline.
// No sync fs calls anywhere; everything is async fs/promises.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

// The review's limits, frozen so no later step can widen the gate.
const REVIEW_SCHEMA = Object.freeze({
  minChars: 1,
  maxChars: 140,
  singleLine: true,
  fileName: "entry.txt",
});

// The review, in three beats: the rating, the evidence, the decision.
const REVIEW_BEATS = Object.freeze({
  rating: "Rated 'exceeds expectations' at inventing urgent work,",
  evidence: "then delegating it to me.",
  decision: "Promotion denied: too useful down here.",
});

// Join the beats into the single review line.
function assembleReview(beats: typeof REVIEW_BEATS): string {
  return [beats.rating, beats.evidence, beats.decision].join(" ");
}

// Gatekeeper: length inside 1-140, one line, no stray whitespace, no control chars.
function validateReview(text: string): void {
  const chars = [...text].length;
  if (chars < REVIEW_SCHEMA.minChars || chars > REVIEW_SCHEMA.maxChars) {
    throw new Error(`review must be ${REVIEW_SCHEMA.minChars}-${REVIEW_SCHEMA.maxChars} chars, got ${chars}`);
  }
  if (REVIEW_SCHEMA.singleLine && text.includes("\n")) {
    throw new Error("review must be a single line");
  }
  if (text.trim() !== text) {
    throw new Error("review must not start or end with whitespace");
  }
  // Guard: no invisible control characters may sneak into the review.
  if (/[\u0000-\u001F\u007F]/.test(text)) {
    throw new Error("review must not contain control characters");
  }
}

// Where the entry goes: env override, else the harness default.
function resolveOutputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
}

// Short fingerprint of the text, for the run log.
function fingerprint(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 12);
}

// Write the review, then read it back and compare byte-for-byte.
async function publishReview(text: string): Promise<void> {
  const outDir = resolveOutputDir();
  await mkdir(outDir, { recursive: true });
  const target = join(outDir, REVIEW_SCHEMA.fileName);
  await writeFile(target, text, "utf8");
  const roundTrip = await readFile(target, "utf8");
  if (roundTrip !== text) {
    throw new Error("round-trip check failed: file differs from the review");
  }
  console.log(`review written (${[...text].length} chars, sha256 ${fingerprint(text)}): ${text}`);
}

const review = assembleReview(REVIEW_BEATS);
validateReview(review);
await publishReview(review);
