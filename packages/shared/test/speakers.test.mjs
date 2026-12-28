import assert from "node:assert/strict";
import test from "node:test";
import { createSpeakerTracker, SPEAKER_INTERVAL_MS } from "../src/speakers.ts";

test("local and remote reports can arrive separately without replacing other speakers", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const updates = [];
  const speakers = createSpeakerTracker((active) => updates.push(active));

  speakers.hear(0);
  assert.deepEqual(updates.at(-1), new Set([0]));
  t.mock.timers.tick(SPEAKER_INTERVAL_MS);
  speakers.hear(42);
  assert.deepEqual(updates.at(-1), new Set([0, 42]));
  speakers.hear(7);
  speakers.hear(11);
  speakers.hear(0);
  assert.deepEqual(updates.at(-1), new Set([0, 42, 7, 11]));
  assert.equal(updates.length, 4);

  // Only 42 keeps talking. The others should expire independently.
  t.mock.timers.tick(SPEAKER_INTERVAL_MS);
  speakers.hear(42);
  t.mock.timers.tick(SPEAKER_INTERVAL_MS);
  assert.deepEqual(updates.at(-1), new Set([42]));
  t.mock.timers.tick(SPEAKER_INTERVAL_MS);
  assert.deepEqual(updates.at(-1), new Set());
});

test("mute and departure remove one ring immediately, teardown cancels pending updates", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const updates = [];
  const speakers = createSpeakerTracker((active) => updates.push(active));
  speakers.hear(42);
  speakers.hear(0);
  speakers.stop(42);
  assert.deepEqual(updates.at(-1), new Set([0]));
  speakers.clear();
  t.mock.timers.tick(1000);
  assert.deepEqual(updates.at(-1), new Set());
  assert.equal(updates.length, 4);
});
