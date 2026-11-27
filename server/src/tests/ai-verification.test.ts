import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  verifyQuestionBatch,
  MODEL_WATERFALL,
  hasBalancedLatexBraces,
  validateQuestionDeterministic,
} from '../services/aiVerification.service';

describe('AI Verification Engine Tests', () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls: Array<{ url: string; options?: any }> = [];

  beforeEach(() => {
    fetchCalls = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockGeminiResponse(handler: (url: string, options?: any) => { status: number; body: any }) {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      fetchCalls.push({ url, options: init });
      const res = handler(url, init);
      return {
        ok: res.status >= 200 && res.status < 300,
        status: res.status,
        statusText: res.status === 200 ? 'OK' : res.status === 429 ? 'Too Many Requests' : 'Error',
        text: async () => (typeof res.body === 'string' ? res.body : JSON.stringify(res.body)),
        json: async () => (typeof res.body === 'string' ? JSON.parse(res.body) : res.body),
      } as any;
    }) as typeof fetch;
  }

  test('valid question returns status passed and modelUsed gemini-3.1-flash-lite', async () => {
    const validQuestion = {
      question: 'What is the value of $\\int_0^1 x^2 \\, dx$?',
      type: 'SINGLE_CHOICE',
      options: ['$\\frac{1}{3}$', '$\\frac{1}{2}$', '1', '0'],
      correctAnswer: 0,
    };

    mockGeminiResponse(() => ({
      status: 200,
      body: {
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
            },
          },
        ],
      },
    }));

    const results = await verifyQuestionBatch([validQuestion], 'test-api-key');

    assert.equal(results.length, 1);
    assert.equal(results[0].questionIndex, 0);
    assert.equal(results[0].status, 'passed');
    assert.equal(results[0].reason, null);
    assert.equal(results[0].modelUsed, 'gemini-3.1-flash-lite');
    assert.equal(fetchCalls.length, 1);
    assert.ok(fetchCalls[0].url.includes('models/gemini-3.1-flash-lite:generateContent'));
  });

  test('question with unclosed LaTeX brace returns status flagged', async () => {
    const brokenLatexQuestion = {
      question: 'What is the value of $\\frac{a}{b$ when $a=1$ and $b=2$?',
      type: 'SINGLE_CHOICE',
      options: ['0.5', '1', '2', '4'],
      correctAnswer: 0,
    };

    // Should be caught deterministically without calling external API
    mockGeminiResponse(() => {
      throw new Error('fetch should not be called for deterministic failure');
    });

    const results = await verifyQuestionBatch([brokenLatexQuestion], 'test-api-key');

    assert.equal(results.length, 1);
    assert.equal(results[0].questionIndex, 0);
    assert.equal(results[0].status, 'flagged');
    assert.ok(results[0].reason?.toLowerCase().includes('brace') || results[0].reason?.toLowerCase().includes('latex'));
    assert.equal(results[0].modelUsed, 'deterministic');
    assert.equal(fetchCalls.length, 0, 'No API calls should be made when LaTeX brackets fail');
  });

  test('question missing option 4 returns status flagged', async () => {
    const missingOptionQuestion = {
      question: 'Which of the following elements has the highest electronegativity?',
      type: 'SINGLE_CHOICE',
      options: ['Fluorine', 'Chlorine', 'Oxygen'], // Only 3 options
      correctAnswer: 0,
    };

    mockGeminiResponse(() => {
      throw new Error('fetch should not be called for missing options');
    });

    const results = await verifyQuestionBatch([missingOptionQuestion], 'test-api-key');

    assert.equal(results.length, 1);
    assert.equal(results[0].questionIndex, 0);
    assert.equal(results[0].status, 'flagged');
    assert.ok(results[0].reason?.toLowerCase().includes('option'));
    assert.equal(results[0].modelUsed, 'deterministic');
    assert.equal(fetchCalls.length, 0);
  });

  test('429 quota exhaustion waterfalls through all 5 models in order', async () => {
    const validQuestion = {
      question: 'Find the derivative of $f(x) = \\sin(x)$.',
      type: 'SINGLE_CHOICE',
      options: ['$\\cos(x)$', '$-\\cos(x)$', '$\\tan(x)$', '1'],
      correctAnswer: 0,
    };

    const modelsAttempted: string[] = [];

    mockGeminiResponse((url) => {
      for (const m of MODEL_WATERFALL) {
        if (url.includes(`models/${m}:`)) {
          modelsAttempted.push(m);
          if (m === 'gemini-3.6-flash') {
            // Last model succeeds
            return {
              status: 200,
              body: {
                candidates: [
                  {
                    content: {
                      parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
                    },
                  },
                ],
              },
            };
          } else {
            // First 4 models return 429 quota exceeded
            return {
              status: 429,
              body: {
                error: {
                  code: 429,
                  message: 'Resource has been exhausted (e.g. check quota).',
                  status: 'RESOURCE_EXHAUSTED',
                },
              },
            };
          }
        }
      }
      return { status: 500, body: 'Unknown model' };
    });

    const results = await verifyQuestionBatch([validQuestion], 'test-api-key');

    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'passed');
    assert.equal(results[0].modelUsed, 'gemini-3.6-flash');
    assert.equal(results[0].reason, null);

    // Verify all 5 models were called in exact waterfall sequence
    assert.deepEqual(modelsAttempted, [
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.8-flash',
      'gemini-3.6-flash',
    ]);
  });

  test('all models returning 429 flags question gracefully with exhausted message', async () => {
    const validQuestion = {
      question: 'Solve for x: $2x + 4 = 10$.',
      type: 'SINGLE_CHOICE',
      options: ['3', '2', '4', '5'],
      correctAnswer: 0,
    };

    mockGeminiResponse(() => ({
      status: 429,
      body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED' } },
    }));

    const results = await verifyQuestionBatch([validQuestion], 'test-api-key');

    assert.equal(results.length, 1);
    assert.equal(results[0].status, 'flagged');
    assert.equal(results[0].modelUsed, 'none');
    assert.ok(
      results[0].reason?.includes('429') ||
        results[0].reason?.toLowerCase().includes('exhausted') ||
        results[0].reason?.toLowerCase().includes('quota')
    );
    assert.equal(fetchCalls.length, MODEL_WATERFALL.length);
  });

  test('empty question text is flagged immediately without calling fetch', async () => {
    const emptyQuestion = {
      question: '   ',
      type: 'SINGLE_CHOICE',
      options: ['A', 'B', 'C', 'D'],
      correctAnswer: 0,
    };

    mockGeminiResponse(() => {
      throw new Error('fetch should not be called');
    });

    const results = await verifyQuestionBatch([emptyQuestion], 'test-api-key');

    assert.equal(results[0].status, 'flagged');
    assert.equal(results[0].modelUsed, 'deterministic');
    assert.ok(results[0].reason?.toLowerCase().includes('empty'));
    assert.equal(fetchCalls.length, 0);
  });

  test('supports questions with object-style options dictionary', async () => {
    const objectQuestion = {
      question: 'Which gas is most abundant in Earth atmosphere?',
      type: 'SINGLE_CHOICE',
      options: {
        '1': 'Nitrogen',
        '2': 'Oxygen',
        '3': 'Argon',
        '4': 'Carbon dioxide',
      },
      correctAnswer: '1',
    };

    mockGeminiResponse(() => ({
      status: 200,
      body: {
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
            },
          },
        ],
      },
    }));

    const results = await verifyQuestionBatch([objectQuestion], 'test-api-key');

    assert.equal(results[0].status, 'passed');
    assert.equal(results[0].reason, null);
  });

  test('numerical question without options passes deterministic checks and verifies', async () => {
    const numericalQuestion = {
      question: 'Calculate the value of $\\pi$ rounded to two decimal places.',
      type: 'NUMERICAL',
      correctAnswer: 3.14,
    };

    mockGeminiResponse(() => ({
      status: 200,
      body: {
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
            },
          },
        ],
      },
    }));

    const results = await verifyQuestionBatch([numericalQuestion], 'test-api-key');

    assert.equal(results[0].status, 'passed');
    assert.equal(results[0].reason, null);
  });

  test('AI flagging quality or broken reference preserves reason and marks flagged', async () => {
    const ambiguousQuestion = {
      question: 'In the circuit shown in Figure 1, find the current.',
      type: 'SINGLE_CHOICE',
      options: ['1 A', '2 A', '3 A', '4 A'],
      correctAnswer: 0,
    };

    mockGeminiResponse(() => ({
      status: 200,
      body: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    status: 'flagged',
                    reason: 'Question refers to Figure 1 but no diagram is attached',
                  }),
                },
              ],
            },
          },
        ],
      },
    }));

    const results = await verifyQuestionBatch([ambiguousQuestion], 'test-api-key');

    assert.equal(results[0].status, 'flagged');
    assert.equal(results[0].reason, 'Question refers to Figure 1 but no diagram is attached');
    assert.equal(results[0].modelUsed, 'gemini-3.1-flash-lite');
  });

  test('handles markdown code block wrapped JSON response from Gemini', async () => {
    const validQuestion = {
      question: 'What is the speed of light in vacuum?',
      type: 'SINGLE_CHOICE',
      options: ['$3 \\times 10^8$ m/s', '$3 \\times 10^6$ m/s', '$3 \\times 10^5$ m/s', 'Infinity'],
      correctAnswer: 0,
    };

    mockGeminiResponse(() => ({
      status: 200,
      body: {
        candidates: [
          {
            content: {
              parts: [
                {
                  text: '```json\n{\n  "status": "passed",\n  "reason": null\n}\n```',
                },
              ],
            },
          },
        ],
      },
    }));

    const results = await verifyQuestionBatch([validQuestion], 'test-api-key');

    assert.equal(results[0].status, 'passed');
    assert.equal(results[0].reason, null);
  });

  test('hasBalancedLatexBraces helper correctly detects unclosed and escaped braces', () => {
    assert.equal(hasBalancedLatexBraces('\\frac{a}{b}'), true);
    assert.equal(hasBalancedLatexBraces('\\frac{a}{b'), false);
    assert.equal(hasBalancedLatexBraces('Formula with \\{ literal \\} braces'), true);
    assert.equal(hasBalancedLatexBraces('Plain text with no math'), true);
    assert.equal(hasBalancedLatexBraces('Unmatched } brace'), false);
  });
});
