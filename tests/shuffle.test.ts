import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  seededShuffle,
  getOptionPermutation,
  mapShuffledToCanonical,
  mapCanonicalToShuffled,
} from '../server/src/utils/shuffle';

describe('Deterministic Per-Attempt Shuffling', () => {
  it('produces identical question order for the same seed and different order across seeds', () => {
    const questions = Array.from({ length: 20 }, (_, i) => `q-${i + 1}`);
    const orderA1 = seededShuffle(questions, 'attempt-alpha:sec-1');
    const orderA2 = seededShuffle(questions, 'attempt-alpha:sec-1');
    const orderB = seededShuffle(questions, 'attempt-beta:sec-1');

    assert.deepEqual(orderA1, orderA2);
    assert.notDeepEqual(orderA1, orderB);
    assert.deepEqual([...orderA1].sort(), [...questions].sort());
  });

  it('maps shuffled option indices to canonical indices and back accurately', () => {
    const perm = getOptionPermutation(4, 'attempt-123:question-456');
    assert.equal(perm.length, 4);
    assert.deepEqual([...perm].sort((a, b) => a - b), [0, 1, 2, 3]);

    for (let shuffledIdx = 0; shuffledIdx < 4; shuffledIdx++) {
      const canonical = mapShuffledToCanonical([shuffledIdx], perm);
      assert.equal(canonical[0], perm[shuffledIdx]);
      const roundTrip = mapCanonicalToShuffled(canonical, perm);
      assert.deepEqual(roundTrip, [shuffledIdx]);
    }
  });
});
