import fs from 'node:fs';
import path from 'node:path';
import prisma from '../config/database';
import { normalizeChapterName } from '../utils/chapterNormalizer';

/**
 * Returns the resolved absolute paths for the uploads and diagrams directories.
 * Handles different current working directories (project root vs server root).
 */
export function getUploadDirs(): { uploadsDir: string; diagramsDir: string } {
  let uploadsDir: string;

  if (process.cwd().endsWith('server') || process.cwd().endsWith(`server${path.sep}`)) {
    uploadsDir = path.resolve(process.cwd(), 'uploads');
  } else if (fs.existsSync(path.resolve(process.cwd(), 'server'))) {
    uploadsDir = path.resolve(process.cwd(), 'server/uploads');
  } else {
    // Fallback relative to __dirname (services -> src -> server)
    uploadsDir = path.resolve(__dirname, '../../uploads');
  }

  const diagramsDir = path.join(uploadsDir, 'diagrams');
  return { uploadsDir, diagramsDir };
}

/**
 * Ensures that the uploads and diagrams directories exist on disk.
 */
export function ensureUploadDirs(): { uploadsDir: string; diagramsDir: string } {
  const dirs = getUploadDirs();
  if (!fs.existsSync(dirs.uploadsDir)) {
    fs.mkdirSync(dirs.uploadsDir, { recursive: true });
  }
  if (!fs.existsSync(dirs.diagramsDir)) {
    fs.mkdirSync(dirs.diagramsDir, { recursive: true });
  }
  return dirs;
}

/**
 * Sanitizes a filename to avoid path traversal and invalid characters.
 */
export function sanitizeFilename(filename: string): string {
  const base = path.basename(filename);
  const sanitized = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return sanitized || `diagram_${Date.now()}.png`;
}

/**
 * Copies a source diagram asset into the local diagrams upload directory.
 * Returns the relative URL path with forward slashes (/uploads/diagrams/<filename>),
 * or null if the source file does not exist.
 *
 * Checks primary resolved source as well as common dataset locations for relative paths.
 *
 * @param sourcePath Absolute or relative filesystem path to the source image
 * @param targetFilename Optional target filename; defaults to sanitized basename of sourcePath
 * @returns Relative URL `/uploads/diagrams/<filename>` or null if source cannot be found
 */
export async function copyDiagramAsset(
  sourcePath: string,
  targetFilename?: string
): Promise<string | null> {
  if (!sourcePath || typeof sourcePath !== 'string') {
    return null;
  }

  const { diagramsDir } = ensureUploadDirs();

  // If the path is already a served uploads URL, check if it exists in diagramsDir
  if (sourcePath.startsWith('/uploads/diagrams/')) {
    const existingName = path.basename(sourcePath);
    const existingFile = path.join(diagramsDir, existingName);
    if (fs.existsSync(existingFile)) {
      return `/uploads/diagrams/${existingName}`;
    }
  }

  let resolvedSource = path.resolve(sourcePath);

  if (!fs.existsSync(resolvedSource)) {
    // Check candidate base paths for relative downloads/diagrams paths
    const candidates = [
      path.resolve(process.cwd(), sourcePath),
      path.resolve(process.cwd(), 'server', sourcePath),
      path.resolve('c:/Users/rmk19/OneDrive/Documents/questions', sourcePath),
      path.resolve('c:/Users/rmk19/OneDrive/Documents/questions/data', sourcePath),
    ];
    let found = false;
    for (const cand of candidates) {
      if (fs.existsSync(cand)) {
        try {
          if (fs.statSync(cand).isFile()) {
            resolvedSource = cand;
            found = true;
            break;
          }
        } catch {
          // ignore stat error
        }
      }
    }
    if (!found) {
      return null;
    }
  }

  try {
    const stat = fs.statSync(resolvedSource);
    if (!stat.isFile()) {
      return null;
    }
  } catch {
    return null;
  }

  const safeFilename = sanitizeFilename(targetFilename || sourcePath);
  const destinationPath = path.join(diagramsDir, safeFilename);

  // If source and destination are the exact same path, or destination already exists with same size, skip copy
  if (path.resolve(destinationPath) !== path.resolve(resolvedSource)) {
    let skipCopy = false;
    try {
      if (fs.existsSync(destinationPath)) {
        const destStat = fs.statSync(destinationPath);
        const srcStat = fs.statSync(resolvedSource);
        if (destStat.size === srcStat.size) {
          skipCopy = true;
        }
      }
    } catch {
      // ignore stat error
    }
    if (!skipCopy) {
      await fs.promises.copyFile(resolvedSource, destinationPath);
    }
  }

  // Always return URL with forward slashes regardless of OS
  return `/uploads/diagrams/${safeFilename}`;
}

/**
 * Resolves a diagram source path to an absolute filesystem path.
 * Checks known question locations and candidate directories.
 * Returns the absolute path if found, or null.
 */
export function resolveDiagramAssetPath(sourcePath: string): string | null {
  if (!sourcePath || typeof sourcePath !== 'string') {
    return null;
  }

  const { diagramsDir, uploadsDir } = ensureUploadDirs();

  if (sourcePath.startsWith('/uploads/diagrams/')) {
    const existingName = path.basename(sourcePath);
    const existingFile = path.join(diagramsDir, existingName);
    if (fs.existsSync(existingFile)) return existingFile;
  }

  if (sourcePath.startsWith('/uploads/')) {
    const rel = sourcePath.replace(/^\/uploads\//, '');
    const existingFile = path.join(uploadsDir, rel);
    if (fs.existsSync(existingFile)) return existingFile;
  }

  let resolvedSource = path.resolve(sourcePath);
  if (fs.existsSync(resolvedSource)) {
    try {
      if (fs.statSync(resolvedSource).isFile()) return resolvedSource;
    } catch {}
  }

  const candidates = [
    path.resolve(process.cwd(), sourcePath),
    path.resolve(process.cwd(), 'server', sourcePath),
    path.resolve(process.cwd(), 'client', sourcePath),
    path.resolve('c:/Users/rmk19/OneDrive/Documents/questions', sourcePath),
    path.resolve('c:/Users/rmk19/OneDrive/Documents/questions/data', sourcePath),
    path.resolve('c:/Users/rmk19/OneDrive/Documents/questions/downloads', sourcePath),
    path.resolve(diagramsDir, path.basename(sourcePath)),
    path.resolve(uploadsDir, path.basename(sourcePath)),
  ];

  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      try {
        if (fs.statSync(cand).isFile()) {
          return cand;
        }
      } catch {}
    }
  }

  return null;
}

export interface ImportResult {
  imported: number;
  failed: number;
  errors: Array<{ index: number; question: string; error: string }>;
  questions: any[];
}

/**
 * Imports verified questions into the CBT PostgreSQL database.
 * Auto-creates Subject and Chapter if they do not exist.
 * Preserves raw LaTeX formulas, question text, and options verbatim.
 * Copies referenced diagram assets into server/uploads/diagrams.
 */
export async function importVerifiedQuestions(questions: any[]): Promise<ImportResult> {
  const result: ImportResult = {
    imported: 0,
    failed: 0,
    errors: [],
    questions: [],
  };

  if (!Array.isArray(questions) || questions.length === 0) {
    return result;
  }

  // Cache existing subjects and chapters to minimize DB queries
  const subjects = await prisma.subject.findMany({
    include: { chapters: true },
  });

  for (let i = 0; i < questions.length; i++) {
    const item = questions[i];
    let rawQuestionText = '';

    try {
      // 1. Resolve Subject
      // Priority:
      // a) Explicit subject name/code from item (item.subject || item.subjectName)
      // b) Valid subjectId passed in item
      // c) Fallback to 'General'
      let subject: any = null;
      const rawSubjectName = String(item.subject || item.subjectName || '').trim();

      if (rawSubjectName) {
        subject = subjects.find(
          (s) =>
            s.name.toLowerCase() === rawSubjectName.toLowerCase() ||
            s.code.toLowerCase() === rawSubjectName.toLowerCase()
        );

        if (!subject) {
          // Auto-create subject with unique 4-character code
          const baseCode = (
            rawSubjectName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || 'SUBJ'
          ).toUpperCase();
          let code = baseCode;
          let counter = 1;
          while (subjects.some((s) => s.code === code)) {
            code = `${baseCode.slice(0, 3)}${counter++}`;
          }

          subject = await prisma.subject.create({
            data: {
              name: rawSubjectName,
              code,
              order: subjects.length + 1,
            },
            include: { chapters: true },
          });
          subjects.push(subject);
        }
      } else if (item.subjectId) {
        subject = subjects.find((s) => s.id === item.subjectId);
      }

      if (!subject) {
        // Fallback to 'General'
        subject = subjects.find(
          (s) => s.name.toLowerCase() === 'general' || s.code.toLowerCase() === 'gene'
        );
        if (!subject) {
          subject = await prisma.subject.create({
            data: {
              name: 'General',
              code: 'GENE',
              order: subjects.length + 1,
            },
            include: { chapters: true },
          });
          subjects.push(subject);
        }
      }

      // 2. Resolve Chapter
      // Priority:
      // a) Explicit chapter / topic name (item.chapter || item.topic || item.chapterName) within resolved subject
      // b) Valid chapterId passed in item if it belongs to this subject or is valid
      const rawChapterInput = String(
        item.chapter || item.topic || item.chapterName || ''
      ).trim();
      const rawChapterName = rawChapterInput
        ? normalizeChapterName(rawChapterInput, subject.name)
        : '';
      let chapterId: string | null = null;

      if (rawChapterName) {
        let chapter = subject.chapters.find(
          (c: any) => c.name.toLowerCase() === rawChapterName.toLowerCase()
        );

        if (!chapter) {
          chapter = await prisma.chapter.create({
            data: {
              name: rawChapterName,
              subjectId: subject.id,
            },
          });
          subject.chapters.push(chapter);
        }
        chapterId = chapter.id;
      } else if (item.chapterId) {
        const matchingChapter = subject.chapters.find((c: any) => c.id === item.chapterId);
        if (matchingChapter) {
          chapterId = matchingChapter.id;
        } else {
          const existingCh = await prisma.chapter.findUnique({ where: { id: item.chapterId } });
          if (existingCh) {
            chapterId = existingCh.id;
          }
        }
      }

      // 3. Question Type Normalization
      const rawType = String(item.type || item.questionType || 'SINGLE_CHOICE').toUpperCase();
      const type =
        rawType === 'MULTIPLE_CHOICE'
          ? 'MULTIPLE_CHOICE'
          : rawType === 'NUMERICAL' || rawType === 'INTEGER' || rawType === 'NUMERIC'
            ? 'NUMERICAL'
            : 'SINGLE_CHOICE';

      // 4. Verbatim Question Text
      rawQuestionText =
        item.text ?? item.latexQuestion ?? item.question ?? item.questionText ?? '';
      if (typeof rawQuestionText !== 'string' || rawQuestionText.trim().length === 0) {
        throw new Error('Question text is missing or empty');
      }

      // 5. Options Formatting (Verbatim preservation + option diagrams)
      let options: Array<string | { text: string; imageUrl: string }> | null = null;
      if (type !== 'NUMERICAL') {
        let rawOptTexts: string[] = [];
        let rawOptObjs: any[] = [];

        if (Array.isArray(item.latexOptions) && item.latexOptions.length > 0) {
          rawOptObjs = item.latexOptions;
          rawOptTexts = item.latexOptions.map((opt: any) =>
            typeof opt === 'string' ? opt : String(opt?.latex ?? opt?.text ?? '')
          );
        } else if (item.latexOptions && typeof item.latexOptions === 'object') {
          rawOptObjs = Object.values(item.latexOptions);
          rawOptTexts = rawOptObjs.map((v: any) =>
            typeof v === 'string' ? v : String(v?.latex ?? v?.text ?? '')
          );
        } else if (Array.isArray(item.options)) {
          rawOptObjs = item.options;
          rawOptTexts = item.options.map((opt: any) =>
            typeof opt === 'string' ? opt : String(opt?.text ?? opt?.latex ?? opt?.value ?? '')
          );
        } else if (item.options && typeof item.options === 'object') {
          rawOptObjs = Object.values(item.options);
          rawOptTexts = rawOptObjs.map((v: any) =>
            typeof v === 'string' ? v : String(v?.text ?? v?.latex ?? '')
          );
        }

        options = await Promise.all(
          rawOptTexts.map(async (optText, idx) => {
            const optObj = rawOptObjs[idx];
            const optDiagCandidate =
              (typeof optObj === 'object' && optObj !== null
                ? optObj.imageUrl || optObj.diagramPath
                : null) ||
              item.optionDiagrams?.[idx] ||
              item.optionDiagrams?.[String(idx + 1)] ||
              (Array.isArray(item.latexOptions) ? item.latexOptions[idx]?.diagramPath : null) ||
              null;

            if (optDiagCandidate && typeof optDiagCandidate === 'string') {
              const copiedOptUrl = await copyDiagramAsset(optDiagCandidate);
              if (copiedOptUrl) {
                return { text: optText, imageUrl: copiedOptUrl };
              }
            }
            return optText;
          })
        );
      }

      // 6. Correct Answer Resolution
      const resolveOptionIndex = (rawKey: any): number => {
        const strKey = String(rawKey ?? '').trim();
        if (!strKey) return 0;

        let matchedIdx = -1;
        if (Array.isArray(item.latexOptions)) {
          matchedIdx = item.latexOptions.findIndex(
            (o: any) => String(o?.key) === strKey || String(o?.id) === strKey
          );
        }
        if (matchedIdx === -1 && Array.isArray(item.options)) {
          matchedIdx = item.options.findIndex(
            (o: any) => String(o?.key) === strKey || String(o?.id) === strKey
          );
        }
        if (matchedIdx !== -1) return matchedIdx;

        const maxOpts = options?.length || 4;
        const parsed = parseInt(strKey, 10);
        if (!isNaN(parsed)) {
          if (parsed >= 1 && parsed <= maxOpts) return parsed - 1;
          if (parsed >= 0 && parsed < maxOpts) return parsed;
        }

        const upper = strKey.toUpperCase();
        if (/^[A-Z]$/.test(upper)) {
          const letterIdx = upper.charCodeAt(0) - 65;
          if (letterIdx >= 0 && letterIdx < maxOpts) return letterIdx;
        }

        return 0;
      };

      let correctAnswer: any = null;
      if (type === 'NUMERICAL') {
        const rawNum =
          item.correctAnswer !== undefined && item.correctAnswer !== null
            ? item.correctAnswer
            : Array.isArray(item.correctOptions) && item.correctOptions.length > 0
              ? item.correctOptions[0]
              : (item.answer ?? item.correctOption);
        if (rawNum !== undefined && rawNum !== null && String(rawNum).trim() !== '') {
          const parsedNum = typeof rawNum === 'number' ? rawNum : parseFloat(String(rawNum));
          correctAnswer = isNaN(parsedNum) ? 0 : parsedNum;
        } else {
          correctAnswer = 0;
        }
      } else if (type === 'SINGLE_CHOICE') {
        if (typeof item.correctAnswer === 'number') {
          correctAnswer = item.correctAnswer;
        } else if (Array.isArray(item.correctOptions) && item.correctOptions.length > 0) {
          correctAnswer = resolveOptionIndex(item.correctOptions[0]);
        } else if (item.correctAnswer !== undefined && item.correctAnswer !== null && String(item.correctAnswer).trim() !== '') {
          correctAnswer = resolveOptionIndex(item.correctAnswer);
        } else if (item.correctOption !== undefined && item.correctOption !== null) {
          correctAnswer = resolveOptionIndex(item.correctOption);
        } else if (item.answer !== undefined && item.answer !== null) {
          correctAnswer = resolveOptionIndex(item.answer);
        } else {
          correctAnswer = 0;
        }
      } else if (type === 'MULTIPLE_CHOICE') {
        if (Array.isArray(item.correctAnswer)) {
          correctAnswer = item.correctAnswer.map((v: any) =>
            typeof v === 'number' ? v : resolveOptionIndex(v)
          );
        } else if (Array.isArray(item.correctOptions) && item.correctOptions.length > 0) {
          correctAnswer = item.correctOptions.map(resolveOptionIndex);
        } else if (typeof item.correctAnswer === 'string' && item.correctAnswer.trim() !== '') {
          correctAnswer = item.correctAnswer.split(',').map((s: string) => resolveOptionIndex(s));
        } else {
          correctAnswer = [0];
        }
      }

      // 7. Diagram Asset Copying
      let imageUrl: string | null = null;
      const hasDiagram =
        item.hasDiagram !== undefined
          ? Boolean(item.hasDiagram)
          : Boolean(item.diagramPath);
      const diagramSource = hasDiagram ? (item.diagramPath || item.localImagePath) : null;
      if (hasDiagram) {
        if (diagramSource) {
          const copiedUrl = await copyDiagramAsset(diagramSource);
          if (copiedUrl) {
            imageUrl = copiedUrl;
          }
        } else if (item.imageUrl) {
          imageUrl = item.imageUrl;
        }
      }

      // 8. Tags and Metadata
      const tags: string[] = Array.isArray(item.tags) ? [...item.tags] : [];
      if (item.exam && !tags.includes(item.exam)) tags.push(item.exam);
      if (item.targetExam && !tags.includes(item.targetExam)) tags.push(item.targetExam);
      if (item.subTopic && !tags.includes(item.subTopic)) tags.push(item.subTopic);
      if (item.paperTitle && !tags.includes(item.paperTitle)) tags.push(item.paperTitle);
      if (item.verificationModel && !tags.includes(`ai:${item.verificationModel}`)) {
        tags.push(`ai:${item.verificationModel}`);
      }
      if (item.verificationStatus === 'passed' && !tags.includes('ai-verified')) {
        tags.push('ai-verified');
      }

      // 9. Explanation / Solution Extraction
      let explanation: string | null =
        item.explanation ??
        item.solution ??
        item.detailedSolution ??
        item.answerExplanation ??
        item.solutionText ??
        item.sol ??
        null;

      if (typeof explanation === 'string') {
        const trimmed = explanation.trim();
        if (
          trimmed === 'Verified via Gemini AI Auditor.' ||
          trimmed === 'Verified via Gemini AI Auditor' ||
          trimmed.toLowerCase() === 'verified via gemini ai auditor.'
        ) {
          explanation = null;
        } else {
          explanation = trimmed || null;
        }
      } else {
        explanation = null;
      }

      const marks = typeof item.marks === 'number' ? item.marks : 4;
      const negativeMarks = typeof item.negativeMarks === 'number' ? item.negativeMarks : 1;
      const difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(
        String(item.difficulty || '').toUpperCase()
      )
        ? (String(item.difficulty).toUpperCase() as 'EASY' | 'MEDIUM' | 'HARD')
        : 'MEDIUM';

      // 10. Create Question Record in Database
      const createdQuestion = await prisma.question.create({
        data: {
          type: type as any,
          text: rawQuestionText,
          options: options ? (options as any) : undefined,
          correctAnswer,
          marks,
          negativeMarks,
          difficulty: difficulty as any,
          explanation,
          imageUrl,
          tags,
          subjectId: subject.id,
          chapterId,
          isActive: item.isActive ?? true,
        },
        include: {
          subject: true,
          chapter: true,
        },
      });

      result.imported++;
      result.questions.push(createdQuestion);
    } catch (err: any) {
      result.failed++;
      result.errors.push({
        index: i,
        question: rawQuestionText || 'Question #' + (i + 1),
        error: err?.message || 'Unknown import error',
      });
    }
  }

  return result;
}
