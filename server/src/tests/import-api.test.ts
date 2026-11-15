import { test, describe, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import jwt from 'jsonwebtoken';
import type { Server } from 'node:http';
import { AUTH_CONFIG } from '../config/auth';
import prisma from '../config/database';
import { getUploadDirs } from '../services/questionImport.service';

describe('AI Question Importer API Integration Tests', () => {
  let server: Server;
  let baseUrl: string;
  let adminToken: string;
  let studentToken: string;

  const tempDir = path.join(os.tmpdir(), 'cbt-import-api-test-' + Date.now());
  const dummyDiagramFile = path.join(tempDir, 'sample_diagram.png');
  const dummyDiagramContent = 'test-diagram-binary-content-98765';

  const testSubjectName = 'Test Physics Import Subj ' + Date.now();
  const testChapterName = 'Test Mechanics Chap ' + Date.now();

  const originalFetch = globalThis.fetch;

  before(async () => {
    // Setup test upload asset
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyDiagramFile, dummyDiagramContent);

    // Setup JWT tokens
    adminToken = jwt.sign(
      { userId: 'admin-test-uuid', email: 'admin@cbt-test.com', role: 'ADMIN' },
      AUTH_CONFIG.jwtSecret
    );
    studentToken = jwt.sign(
      { userId: 'student-test-uuid', email: 'student@cbt-test.com', role: 'STUDENT' },
      AUTH_CONFIG.jwtSecret
    );

    // Start Express test server
    process.env.NODE_ENV = 'test';
    const { default: app } = await import('../app');
    server = app.listen(0);
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    // Close server
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    // Clean up temp dir
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }

    // Clean up test DB records
    try {
      const subject = await prisma.subject.findUnique({
        where: { name: testSubjectName },
        include: { questions: true, chapters: true },
      });
      if (subject) {
        await prisma.question.deleteMany({
          where: { subjectId: subject.id },
        });
        await prisma.chapter.deleteMany({
          where: { subjectId: subject.id },
        });
        await prisma.subject.delete({
          where: { id: subject.id },
        });
      }
    } catch {
      // ignore cleanup errors
    }

    // Reset global fetch
    globalThis.fetch = originalFetch;
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Authentication & Authorization Checks
  // ─────────────────────────────────────────────────────────────────────────────

  test('POST /api/questions/ai-verify-batch requires authentication', async () => {
    const res = await fetch(`${baseUrl}/api/questions/ai-verify-batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questions: [{ question: 'Valid text?', options: ['A', 'B', 'C', 'D'] }] }),
    });

    assert.equal(res.status, 401);
  });

  test('POST /api/questions/ai-verify-batch rejects non-admin users', async () => {
    const res = await fetch(`${baseUrl}/api/questions/ai-verify-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questions: [{ question: 'Valid text?', options: ['A', 'B', 'C', 'D'] }] }),
    });

    assert.equal(res.status, 403);
  });

  test('POST /api/questions/import-verified requires authentication', async () => {
    const res = await fetch(`${baseUrl}/api/questions/import-verified`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questions: [] }),
    });

    assert.equal(res.status, 401);
  });

  test('POST /api/questions/import-verified rejects non-admin users', async () => {
    const res = await fetch(`${baseUrl}/api/questions/import-verified`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`,
      },
      body: JSON.stringify({ questions: [] }),
    });

    assert.equal(res.status, 403);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Input Validation Checks
  // ─────────────────────────────────────────────────────────────────────────────

  test('POST /api/questions/ai-verify-batch validates empty body or missing questions array', async () => {
    const res = await fetch(`${baseUrl}/api/questions/ai-verify-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ questions: [] }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.details || data.error);
  });

  test('POST /api/questions/import-verified validates empty body or missing questions array', async () => {
    const res = await fetch(`${baseUrl}/api/questions/import-verified`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ questions: [] }),
    });

    assert.equal(res.status, 400);
    const data = await res.json();
    assert.ok(data.details || data.error);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. AI Verification Batch Endpoint Execution
  // ─────────────────────────────────────────────────────────────────────────────

  test('POST /api/questions/ai-verify-batch executes verification and returns results', async () => {
    // Intercept outbound fetch to mock Gemini API for this test
    const customFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('generativelanguage.googleapis.com')) {
        return {
          ok: true,
          status: 200,
          statusText: 'OK',
          text: async () =>
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
                  },
                },
              ],
            }),
          json: async () => ({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ status: 'passed', reason: null }) }],
                },
              },
            ],
          }),
        } as any;
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    globalThis.fetch = customFetch;

    const sampleBatch = [
      {
        question: 'Calculate the flux $\\Phi = \\oint \\vec{E} \\cdot d\\vec{A}$.',
        type: 'SINGLE_CHOICE',
        options: ['$\\frac{q}{\\varepsilon_0}$', '$q\\varepsilon_0$', '$\\frac{\\varepsilon_0}{q}$', '$0$'],
        correctAnswer: 0,
      },
      {
        question: 'Calculate with broken brace $\\frac{a}{b',
        type: 'SINGLE_CHOICE',
        options: ['1', '2', '3', '4'],
        correctAnswer: 0,
      },
    ];

    const res = await fetch(`${baseUrl}/api/questions/ai-verify-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        questions: sampleBatch,
        apiKey: 'test-api-key-xyz',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.results, 'Response should contain results array');
    assert.equal(data.results.length, 2);

    // First question should have passed
    assert.equal(data.results[0].questionIndex, 0);
    assert.equal(data.results[0].status, 'passed');

    // Second question has unclosed brace and should be flagged deterministically
    assert.equal(data.results[1].questionIndex, 1);
    assert.equal(data.results[1].status, 'flagged');
    assert.match(data.results[1].reason, /brace/i);
  });

  test('POST /api/questions/ai-verify-batch accepts apiKeyOverride and passes validation', async () => {
    const sampleBatch = [
      {
        question: 'What is the speed of light in vacuum?',
        type: 'SINGLE_CHOICE',
        options: ['$3 \\times 10^8$ m/s', '$3 \\times 10^6$ m/s', '$3 \\times 10^7$ m/s', '$3 \\times 10^5$ m/s'],
        correctAnswer: 0,
      },
    ];

    const res = await fetch(`${baseUrl}/api/questions/ai-verify-batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        questions: sampleBatch,
        apiKeyOverride: 'test-override-key-456',
      }),
    });

    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.results, 'Response should contain results array');
    assert.equal(data.results.length, 1);
    assert.equal(data.results[0].status, 'passed');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Import Verified Questions Endpoint Execution
  // ─────────────────────────────────────────────────────────────────────────────

  test('POST /api/questions/import-verified imports questions into DB with exact verbatim LaTeX and diagram copy', async () => {
    const rawLatexQuestion = 'The kinetic energy of a particle is given by $K = \\frac{1}{2}m v^2$. If $v = \\sqrt{2gh}$, calculate $K$:';
    const rawOptions = [
      '$mgh$',
      '$2mgh$',
      '$\\frac{1}{2}mgh$',
      '$\\frac{mgh}{4}$',
    ];

    const payload = {
      questions: [
        {
          subject: testSubjectName,
          chapter: testChapterName,
          type: 'SINGLE_CHOICE',
          latexQuestion: rawLatexQuestion,
          latexOptions: [
            { key: '1', latex: rawOptions[0] },
            { key: '2', latex: rawOptions[1] },
            { key: '3', latex: rawOptions[2] },
            { key: '4', latex: rawOptions[3] },
          ],
          correctOptions: ['1'],
          marks: 4,
          negativeMarks: 1,
          difficulty: 'MEDIUM',
          explanation: 'Substituting $v = \\sqrt{2gh}$ gives $K = \\frac{1}{2}m(2gh) = mgh$.',
          hasDiagram: true,
          diagramPath: dummyDiagramFile,
          exam: 'JEE_MAIN',
        },
        {
          subject: testSubjectName,
          chapter: testChapterName,
          type: 'NUMERICAL',
          text: 'Find the integer root of $x^2 - 16 = 0$ for $x > 0$:',
          correctAnswer: 4,
          marks: 4,
          negativeMarks: 0,
          difficulty: 'EASY',
          tags: ['algebra', 'roots'],
        },
      ],
    };

    const res = await fetch(`${baseUrl}/api/questions/import-verified`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });

    assert.ok(res.status === 200 || res.status === 201, `Status was ${res.status}`);
    const data = await res.json();
    assert.equal(data.imported, 2, 'Expected 2 questions imported');
    assert.equal(data.failed, 0, 'Expected 0 questions failed');

    // Verify in Prisma database
    const savedSubject = await prisma.subject.findUnique({
      where: { name: testSubjectName },
      include: {
        chapters: true,
        questions: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    assert.ok(savedSubject, 'Subject should have been auto-created');
    assert.equal(savedSubject.chapters.length, 1);
    assert.equal(savedSubject.chapters[0].name, testChapterName);
    assert.equal(savedSubject.questions.length, 2);

    const q1 = savedSubject.questions.find((q) => q.type === 'SINGLE_CHOICE');
    assert.ok(q1, 'Single choice question should exist');
    // Verify verbatim text preservation
    assert.equal(q1.text, rawLatexQuestion, 'LaTeX question text must be preserved VERBATIM');
    assert.deepEqual(q1.options, rawOptions, 'LaTeX options must be preserved VERBATIM');
    assert.equal(q1.correctAnswer, 0, 'Option 1 should map to 0-based index 0');

    // Verify diagram asset copied and saved to imageUrl
    assert.ok(q1.imageUrl, 'imageUrl must be set for question with diagram');
    assert.match(q1.imageUrl, /^\/uploads\/diagrams\//, 'imageUrl must point to /uploads/diagrams/...');

    const { diagramsDir } = getUploadDirs();
    const copiedFileBasename = path.basename(q1.imageUrl);
    const copiedFilePath = path.join(diagramsDir, copiedFileBasename);
    assert.ok(fs.existsSync(copiedFilePath), 'Copied diagram file must exist in diagrams upload directory');
    assert.equal(fs.readFileSync(copiedFilePath, 'utf8'), dummyDiagramContent);

    // Clean up copied file
    try {
      fs.unlinkSync(copiedFilePath);
    } catch {
      // ignore
    }

    const q2 = savedSubject.questions.find((q) => q.type === 'NUMERICAL');
    assert.ok(q2, 'Numerical question should exist');
    assert.equal(q2.text, 'Find the integer root of $x^2 - 16 = 0$ for $x > 0$:');
    assert.equal(q2.correctAnswer, 4);
    assert.equal(q2.options, null);
  });
});
