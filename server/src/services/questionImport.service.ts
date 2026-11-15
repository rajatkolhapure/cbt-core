import fs from 'node:fs';
import path from 'node:path';
import prisma from '../config/database';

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

  // If source and destination are the exact same path, no need to copy
  if (path.resolve(destinationPath) !== path.resolve(resolvedSource)) {
    await fs.promises.copyFile(resolvedSource, destinationPath);
  }

  // Always return URL with forward slashes regardless of OS
  return `/uploads/diagrams/${safeFilename}`;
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
      const rawSubjectName = String(item.subject || item.subjectName || 'General').trim();
      let subject = subjects.find(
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

      // 2. Resolve Chapter
      const rawChapterName = String(
        item.chapter || item.topic || item.chapterName || ''
      ).trim();
      let chapterId: string | null = null;

      if (rawChapterName) {
        let chapter = subject.chapters.find(
          (c) => c.name.toLowerCase() === rawChapterName.toLowerCase()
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
        chapterId = item.chapterId;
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

      // 5. Options Formatting (Verbatim preservation)
      let options: string[] | null = null;
      if (type !== 'NUMERICAL') {
        if (Array.isArray(item.latexOptions) && item.latexOptions.length > 0) {
          options = item.latexOptions.map((opt: any) =>
            typeof opt === 'string' ? opt : String(opt?.latex ?? opt?.text ?? '')
          );
        } else if (item.latexOptions && typeof item.latexOptions === 'object') {
          options = Object.values(item.latexOptions).map((v: any) =>
            typeof v === 'string' ? v : String(v?.latex ?? v?.text ?? '')
          );
        } else if (Array.isArray(item.options)) {
          options = item.options.map((opt: any) =>
            typeof opt === 'string' ? opt : String(opt?.text ?? opt?.latex ?? opt?.value ?? '')
          );
        } else if (item.options && typeof item.options === 'object') {
          options = Object.values(item.options).map((v: any) =>
            typeof v === 'string' ? v : String(v?.text ?? v?.latex ?? '')
          );
        } else {
          options = [];
        }
      }

      // 6. Correct Answer Resolution
      let correctAnswer: any = null;
      if (type === 'NUMERICAL') {
        if (item.correctAnswer !== undefined && item.correctAnswer !== null) {
          correctAnswer =
            typeof item.correctAnswer === 'number'
              ? item.correctAnswer
              : parseFloat(String(item.correctAnswer));
        } else if (Array.isArray(item.correctOptions) && item.correctOptions.length > 0) {
          correctAnswer = parseFloat(String(item.correctOptions[0]));
        } else {
          correctAnswer = 0;
        }
      } else if (type === 'SINGLE_CHOICE') {
        if (typeof item.correctAnswer === 'number') {
          correctAnswer = item.correctAnswer;
        } else if (Array.isArray(item.correctOptions) && item.correctOptions.length > 0) {
          const rawKey = String(item.correctOptions[0]);
          let matchedIdx = -1;
          if (Array.isArray(item.latexOptions)) {
            matchedIdx = item.latexOptions.findIndex(
              (o: any) => String(o?.key) === rawKey || String(o?.id) === rawKey
            );
          }
          if (matchedIdx === -1 && Array.isArray(item.options)) {
            matchedIdx = item.options.findIndex(
              (o: any) => String(o?.key) === rawKey || String(o?.id) === rawKey
            );
          }
          if (matchedIdx !== -1) {
            correctAnswer = matchedIdx;
          } else {
            const parsed = parseInt(rawKey, 10);
            if (!isNaN(parsed) && parsed >= 1 && parsed <= (options?.length || 4)) {
              correctAnswer = parsed - 1;
            } else if (!isNaN(parsed) && parsed >= 0 && parsed < (options?.length || 4)) {
              correctAnswer = parsed;
            } else {
              correctAnswer = 0;
            }
          }
        } else if (typeof item.correctAnswer === 'string') {
          const parsed = parseInt(item.correctAnswer, 10);
          if (!isNaN(parsed) && parsed >= 1 && parsed <= (options?.length || 4)) {
            correctAnswer = parsed - 1;
          } else if (!isNaN(parsed) && parsed >= 0 && parsed < (options?.length || 4)) {
            correctAnswer = parsed;
          } else {
            correctAnswer = 0;
          }
        } else {
          correctAnswer = 0;
        }
      } else if (type === 'MULTIPLE_CHOICE') {
        if (Array.isArray(item.correctAnswer)) {
          correctAnswer = item.correctAnswer;
        } else if (Array.isArray(item.correctOptions)) {
          correctAnswer = item.correctOptions.map((rawKey: any) => {
            const strKey = String(rawKey);
            let idx = -1;
            if (Array.isArray(item.latexOptions)) {
              idx = item.latexOptions.findIndex(
                (o: any) => String(o?.key) === strKey || String(o?.id) === strKey
              );
            }
            if (idx === -1 && Array.isArray(item.options)) {
              idx = item.options.findIndex(
                (o: any) => String(o?.key) === strKey || String(o?.id) === strKey
              );
            }
            if (idx !== -1) return idx;
            const parsed = parseInt(strKey, 10);
            return !isNaN(parsed) && parsed >= 1 ? parsed - 1 : 0;
          });
        } else {
          correctAnswer = [0];
        }
      }

      // 7. Diagram Asset Copying
      let imageUrl: string | null = item.imageUrl || null;
      const diagramSource = item.diagramPath || item.localImagePath;
      if (diagramSource || item.hasDiagram) {
        if (diagramSource) {
          const copiedUrl = await copyDiagramAsset(diagramSource);
          if (copiedUrl) {
            imageUrl = copiedUrl;
          }
        }
      }

      // 8. Tags and Metadata
      const tags: string[] = Array.isArray(item.tags) ? [...item.tags] : [];
      if (item.exam && !tags.includes(item.exam)) tags.push(item.exam);
      if (item.targetExam && !tags.includes(item.targetExam)) tags.push(item.targetExam);
      if (item.subTopic && !tags.includes(item.subTopic)) tags.push(item.subTopic);
      if (item.paperTitle && !tags.includes(item.paperTitle)) tags.push(item.paperTitle);

      const marks = typeof item.marks === 'number' ? item.marks : 4;
      const negativeMarks = typeof item.negativeMarks === 'number' ? item.negativeMarks : 1;
      const difficulty = ['EASY', 'MEDIUM', 'HARD'].includes(
        String(item.difficulty || '').toUpperCase()
      )
        ? (String(item.difficulty).toUpperCase() as 'EASY' | 'MEDIUM' | 'HARD')
        : 'MEDIUM';

      // 9. Create Question Record in Database
      const createdQuestion = await prisma.question.create({
        data: {
          type: type as any,
          text: rawQuestionText,
          options: options ? (options as any) : undefined,
          correctAnswer,
          marks,
          negativeMarks,
          difficulty: difficulty as any,
          explanation: item.explanation || null,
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
