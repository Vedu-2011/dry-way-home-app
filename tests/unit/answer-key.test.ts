import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import key from "../../data/answer-key.json";

const read = (f: string) => readFileSync(new URL(`../../data/answer-key-rerun/${f}`, import.meta.url), "utf8");

test("the second answer-key score is what the scorer printed, and is marked not blind", () => {
  expect(key.rerun.blind).toBe(false);
  for (const [file, s] of [["score-first-try.txt", key.rerun.first], ["score-after-retry.txt", key.rerun.retried]] as const) {
    expect(read(file).split("\n")[0]).toContain(`app ${s.k} of ${key.settled} (${s.pct.toFixed(1)}%, 95% interval ${s.low.toFixed(1)}% to ${s.high.toFixed(1)}%)`);
    expect(read(file)).toContain("settled says dry, key says none: app []");
  }
  const failed = read("score-first-try.txt").split("\n").filter((l) => /^DIFF \d+ \w+ settled /.test(l) && l.includes("app: None"));
  expect(failed).toHaveLength(key.rerun.first.serverErrors);
});
