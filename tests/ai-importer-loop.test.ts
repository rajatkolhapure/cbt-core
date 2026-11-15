import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('AI Importer Verification Micro-batch Loop State Machine', () => {
  interface QuestionItem {
    id: string;
    text: string;
    options: string[];
    verificationStatus: 'pending' | 'passed' | 'flagged';
    flagReason?: string | null;
  }

  // Model the runner logic identical to QuestionImportPage
  function createVerificationRunner(initialQuestions: QuestionItem[], batchSize = 5) {
    let questions = [...initialQuestions];
    let currentIndex = 0;
    let isProcessing = false;
    let isPaused = false;
    const processingRef = { current: { isProcessing: false, isPaused: false } };
    const apiCalls: QuestionItem[][] = [];

    const mockApiPost = async (batch: QuestionItem[]) => {
      apiCalls.push(batch);
      // Simulate network delay
      await new Promise((r) => setTimeout(r, 10));
      return batch.map((_, i) => ({
        questionIndex: i,
        status: 'passed' as const,
        reason: null,
      }));
    };

    const startVerification = async () => {
      if (questions.length === 0) return;

      let idx = currentIndex;
      if (idx >= questions.length) {
        idx = 0;
        currentIndex = 0;
      }

      // CRITICAL FIX: Synchronously set processingRef.current so loop does not break on iteration 0
      processingRef.current = { isProcessing: true, isPaused: false };
      isProcessing = true;
      isPaused = false;

      while (idx < questions.length) {
        if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
          break;
        }

        const batch = questions.slice(idx, idx + batchSize);
        const results = await mockApiPost(batch);

        if (!processingRef.current.isProcessing && !processingRef.current.isPaused) {
          break;
        }

        results.forEach((r) => {
          const absoluteIdx = idx + r.questionIndex;
          if (questions[absoluteIdx]) {
            questions[absoluteIdx].verificationStatus = r.status;
            questions[absoluteIdx].flagReason = r.reason;
          }
        });

        idx += batchSize;
        currentIndex = idx;

        if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
          break;
        }

        await new Promise((r) => setTimeout(r, 10));
      }

      if (idx >= questions.length) {
        processingRef.current = { isProcessing: false, isPaused: false };
        isProcessing = false;
        isPaused = false;
      } else if (processingRef.current.isPaused) {
        processingRef.current = { isProcessing: false, isPaused: true };
        isProcessing = false;
        isPaused = true;
      } else if (!processingRef.current.isProcessing) {
        processingRef.current = { isProcessing: false, isPaused: false };
        isProcessing = false;
        isPaused = false;
      }
    };

    const handlePause = () => {
      processingRef.current = { isProcessing: false, isPaused: true };
      isPaused = true;
      isProcessing = false;
    };

    const handleReset = () => {
      processingRef.current = { isProcessing: false, isPaused: false };
      isProcessing = false;
      isPaused = false;
      currentIndex = 0;
      questions = questions.map((q) => ({
        ...q,
        verificationStatus: 'pending',
        flagReason: null,
      }));
    };

    return {
      get questions() {
        return questions;
      },
      get currentIndex() {
        return currentIndex;
      },
      get isProcessing() {
        return isProcessing;
      },
      get isPaused() {
        return isPaused;
      },
      get apiCalls() {
        return apiCalls;
      },
      startVerification,
      handlePause,
      handleReset,
    };
  }

  test('startVerification processes all micro-batches and marks all questions passed', async () => {
    const sampleQuestions: QuestionItem[] = Array.from({ length: 12 }, (_, i) => ({
      id: `q-${i}`,
      text: `Question ${i}`,
      options: ['A', 'B', 'C', 'D'],
      verificationStatus: 'pending',
    }));

    const runner = createVerificationRunner(sampleQuestions, 5);
    assert.equal(runner.isProcessing, false);
    assert.equal(runner.currentIndex, 0);

    await runner.startVerification();

    assert.equal(runner.isProcessing, false);
    assert.equal(runner.isPaused, false);
    assert.equal(runner.currentIndex, 15); // 0 -> 5 -> 10 -> 15 (>= 12)
    assert.equal(runner.apiCalls.length, 3); // 3 batches (5, 5, 2)
    assert.ok(runner.questions.every((q) => q.verificationStatus === 'passed'));
  });

  test('handlePause stops verification loop after current batch and resume completes it', async () => {
    const sampleQuestions: QuestionItem[] = Array.from({ length: 15 }, (_, i) => ({
      id: `q-${i}`,
      text: `Question ${i}`,
      options: ['A', 'B', 'C', 'D'],
      verificationStatus: 'pending',
    }));

    const runner = createVerificationRunner(sampleQuestions, 5);

    // Start verification in background and pause after 15ms (during batch 1)
    const verificationPromise = runner.startVerification();
    await new Promise((r) => setTimeout(r, 15));
    runner.handlePause();
    await verificationPromise;

    assert.equal(runner.isProcessing, false);
    assert.equal(runner.isPaused, true);
    assert.equal(runner.currentIndex, 5); // Stopped at first batch
    assert.equal(runner.apiCalls.length, 1);

    // Now resume
    await runner.startVerification();

    assert.equal(runner.isProcessing, false);
    assert.equal(runner.isPaused, false);
    assert.equal(runner.currentIndex, 15);
    assert.equal(runner.apiCalls.length, 3); // Total 3 batches
    assert.ok(runner.questions.every((q) => q.verificationStatus === 'passed'));
  });

  test('handleReset aborts processing and resets all questions to pending', async () => {
    const sampleQuestions: QuestionItem[] = Array.from({ length: 10 }, (_, i) => ({
      id: `q-${i}`,
      text: `Question ${i}`,
      options: ['A', 'B', 'C', 'D'],
      verificationStatus: 'pending',
    }));

    const runner = createVerificationRunner(sampleQuestions, 5);

    const verificationPromise = runner.startVerification();
    await new Promise((r) => setTimeout(r, 15));
    runner.handleReset();
    await verificationPromise;

    assert.equal(runner.isProcessing, false);
    assert.equal(runner.isPaused, false);
    assert.equal(runner.currentIndex, 0);
    assert.ok(runner.questions.every((q) => q.verificationStatus === 'pending'));
  });

  test('startVerification restarts from 0 when currentIndex has reached the end', async () => {
    const sampleQuestions: QuestionItem[] = Array.from({ length: 5 }, (_, i) => ({
      id: `q-${i}`,
      text: `Question ${i}`,
      options: ['A', 'B', 'C', 'D'],
      verificationStatus: 'pending',
    }));

    const runner = createVerificationRunner(sampleQuestions, 5);
    await runner.startVerification();
    assert.equal(runner.currentIndex, 5);
    assert.equal(runner.apiCalls.length, 1);

    // Call startVerification again
    await runner.startVerification();
    assert.equal(runner.currentIndex, 5);
    assert.equal(runner.apiCalls.length, 2);
  });
});
