import path from 'path';
import { Request, Response, NextFunction } from 'express';
import { questionService } from '../services/question.service';
import { verifyQuestionBatch } from '../services/aiVerification.service';
import { importVerifiedQuestions, resolveDiagramAssetPath } from '../services/questionImport.service';
import type { AuthRequest } from '../middleware/auth.middleware';

export class QuestionController {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { subjectId, chapterId, type, difficulty, search, page, limit } = req.query;
      const result = await questionService.listQuestions({
        subjectId: subjectId as string,
        chapterId: chapterId as string,
        type: type as string,
        difficulty: difficulty as string,
        search: search as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const question = await questionService.getQuestionById(req.params.id as string);
      res.json({ question });
    } catch (error) {
      next(error);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const question = await questionService.createQuestion(req.body);
      res.status(201).json({ message: 'Question created successfully', question });
    } catch (error) {
      next(error);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const question = await questionService.updateQuestion(req.params.id as string, req.body);
      res.json({ message: 'Question updated successfully', question });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await questionService.deleteQuestion(req.params.id as string);
      res.json({ message: 'Question deleted successfully' });
    } catch (error) {
      next(error);
    }
  }

  async bulkDelete(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { ids } = req.body;
      const result = await questionService.bulkDeleteQuestions(ids);
      res.json({ message: 'Questions deleted successfully', ...result });
    } catch (error) {
      next(error);
    }
  }

  async bulkImport(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await questionService.bulkImport(req.body);
      res.json({ message: 'Bulk import processed', ...result });
    } catch (error) {
      next(error);
    }
  }

  async export(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { subjectId } = req.query;
      const questions = await questionService.exportQuestions(subjectId as string);
      res.json({ questions });
    } catch (error) {
      next(error);
    }
  }

  async listSubjects(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const subjects = await questionService.listSubjects();
      res.json({ subjects });
    } catch (error) {
      next(error);
    }
  }

  async createSubject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const subject = await questionService.createSubject(req.body);
      res.status(201).json({ message: 'Subject created successfully', subject });
    } catch (error) {
      next(error);
    }
  }

  async createChapter(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const chapter = await questionService.createChapter(req.body);
      res.status(201).json({ message: 'Chapter created successfully', chapter });
    } catch (error) {
      next(error);
    }
  }

  async getDiagramAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const sourcePath = req.query.path as string;
      if (!sourcePath) {
        return res.status(400).json({ error: 'Missing path query parameter' });
      }

      const resolved = resolveDiagramAssetPath(sourcePath);
      if (!resolved) {
        return res.status(404).json({ error: 'Diagram asset not found' });
      }

      const ext = path.extname(resolved).toLowerCase();
      const mimeTypes: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp',
        '.bmp': 'image/bmp',
      };

      const contentType = mimeTypes[ext];
      if (!contentType) {
        return res.status(403).json({ error: 'Forbidden file type' });
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(resolved);
    } catch (error) {
      next(error);
    }
  }

  async aiVerifyBatch(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { questions } = req.body;
      const apiKey = req.body.apiKey || req.body.apiKeyOverride;
      const results = await verifyQuestionBatch(questions, apiKey);
      const quotaExceeded = results.some(
        (r) =>
          r.quotaExceeded ||
          (r.reason &&
            (r.reason.includes('quota exceeded') ||
              r.reason.includes('RESOURCE_EXHAUSTED') ||
              r.reason.includes('429')))
      );
      res.json({ success: true, results, quotaExceeded });
    } catch (error) {
      next(error);
    }
  }

  async importVerified(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { questions } = req.body;
      const result = await importVerifiedQuestions(questions);
      res.status(201).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
}

export const questionController = new QuestionController();
