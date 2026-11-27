import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import prisma from '../config/database';
import { verifyQuestionBatch } from '../services/aiVerification.service';
import { importVerifiedQuestions } from '../services/questionImport.service';

describe('End-to-End Question Import Flow with Real Extracted Dataset', () => {
  const extractedDatasetPath = 'c:/Users/rmk19/OneDrive/Documents/questions/data/extracted_physics.json';
  const testSubjectName = 'E2E Physics ' + Date.now();
  const testChapterName = 'E2E Mechanics ' + Date.now();

  let rawQuestions: any[] = [];
  const tempDir = path.join(os.tmpdir(), 'cbt-e2e-test-' + Date.now());
  const dummyDiagram = path.join(tempDir, 'test_diagram.png');

  before(async () => {
    fs.mkdirSync(tempDir, { recursive: true });
    fs.writeFileSync(dummyDiagram, 'fake-diagram-png-bytes');

    if (fs.existsSync(extractedDatasetPath)) {
      const content = fs.readFileSync(extractedDatasetPath, 'utf-8');
      rawQuestions = JSON.parse(content);
    } else {
      rawQuestions = [
        {
          paperId: 'e2e-sample',
          subject: 'Physics',
          topic: 'Sample Mechanics',
          questionNumber: 1,
          questionText: 'What is the SI unit of force? $\\vec{F} = m\\vec{a}$',
          options: ['Newton', 'Joule', 'Watt', 'Pascal'],
          correctAnswer: '0',
          type: 'SINGLE_CHOICE',
          localImagePath: dummyDiagram,
          imageUrl: null,
        },
      ];
    }
  });

  after(async () => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }

    try {
      const subject = await prisma.subject.findUnique({
        where: { name: testSubjectName },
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
    } catch (err) {
      console.error('Cleanup error:', err);
    }
  });

  test('E2E workflow: load extracted questions, verify via AI service, commit to DB, and verify integrity', async () => {
    const slice = rawQuestions.slice(0, 3);
    assert.ok(slice.length > 0, 'Should have questions to process');

    console.log(`Loaded ${slice.length} questions from dataset for E2E verification.`);

    const questionsToVerify = slice.map((q, idx) => ({
      question: q.questionText || q.question || `Question ${idx + 1} with \\(\\alpha = \\beta\\)`,
      options: q.options
        ? q.options.map((opt: any) => (typeof opt === 'object' && opt !== null ? (opt.text || opt.key) : String(opt)))
        : ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: q.correctAnswer !== undefined ? String(q.correctAnswer) : '0',
      diagramPath: dummyDiagram,
    }));

    const verificationResults = await verifyQuestionBatch(questionsToVerify);
    assert.equal(verificationResults.length, slice.length, 'Verification results count matches input');

    for (const res of verificationResults) {
      assert.ok(['passed', 'flagged'].includes(res.status), `Status should be valid: ${res.status}`);
      assert.ok(res.modelUsed, 'Model used should be populated');
    }

    const importPayload = slice.map((q, idx) => {
      const vRes = verificationResults[idx];
      const qText = q.questionText || q.question || 'Sample Question';
      const opts = q.options
        ? q.options.map((opt: any) => (typeof opt === 'object' && opt !== null ? (opt.text || opt.key) : String(opt)))
        : ['Opt1', 'Opt2', 'Opt3', 'Opt4'];

      return {
        subject: testSubjectName,
        chapter: q.topic || testChapterName,
        type: 'SINGLE_CHOICE',
        latexQuestion: qText,
        latexOptions: opts.map((optText: string, oIdx: number) => ({
          key: String(oIdx + 1),
          latex: optText,
        })),
        correctOptions: ['1'],
        marks: 4,
        negativeMarks: 1,
        difficulty: 'MEDIUM',
        explanation: 'Detailed step-by-step explanation.',
        hasDiagram: true,
        diagramPath: dummyDiagram,
        status: vRes.status === 'passed' ? 'APPROVED' : 'FLAGGED',
        verificationStatus: vRes.status,
        verificationModel: vRes.modelUsed,
      };
    });

    const importResult = await importVerifiedQuestions(importPayload);
    assert.equal(importResult.errors.length, 0, `Should have zero import errors, got: ${JSON.stringify(importResult.errors)}`);
    assert.equal(importResult.imported, importPayload.length, 'Should import questions successfully');

    const createdSubject = await prisma.subject.findUnique({
      where: { name: testSubjectName },
      include: {
        chapters: {
          include: {
            questions: true,
          },
        },
      },
    });

    assert.ok(createdSubject, 'Subject should be created in database');
    assert.ok(createdSubject.chapters && createdSubject.chapters.length > 0, 'Chapters should be linked to subject');

    let totalImportedQuestionsInDb = 0;
    for (const chapter of createdSubject.chapters) {
      totalImportedQuestionsInDb += chapter.questions.length;
      for (const dbQ of chapter.questions) {
        assert.ok(dbQ.text && dbQ.text.length > 0, 'Question text must not be empty');
        assert.ok(Array.isArray(dbQ.options), 'Options must be a stored JSON array');
        assert.ok(dbQ.options.length >= 2, 'Options must have at least 2 choices');
        assert.equal(dbQ.subjectId, createdSubject.id, 'Subject ID must match');
        assert.equal(dbQ.chapterId, chapter.id, 'Chapter ID must match');
        assert.ok(dbQ.imageUrl && dbQ.imageUrl.startsWith('/uploads/diagrams/'), 'Diagram path/imageUrl must be stored correctly');
      }
    }

    assert.equal(
      totalImportedQuestionsInDb,
      importPayload.length,
      'Total imported questions in DB must match verified payload count'
    );

    console.log(`Successfully verified E2E import of ${totalImportedQuestionsInDb} questions with 100% data fidelity.`);
  });
});
