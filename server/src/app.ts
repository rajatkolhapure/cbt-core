import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

import authRoutes from './routes/auth.routes';
import questionRoutes from './routes/question.routes';
import examRoutes from './routes/exam.routes';
import adminRoutes from './routes/admin.routes';
import attemptRoutes from './routes/attempt.routes';
import integrityRoutes from './routes/integrity.routes';
import testsRoutes from './routes/tests';
import { errorHandler } from './middleware/error.middleware';

const envCandidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(__dirname, '../.env'),
  path.resolve(process.cwd(), 'server/.env'),
];

for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

const app = express();

// Trust proxy for Cloudflare Tunnel / reverse proxies
app.set('trust proxy', 1);

// Security headers (configured to allow KaTeX fonts & SPA assets)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// CORS configuration (supports custom domains through Cloudflare Tunnel & local dev)
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. same-origin, curl, server-to-server) or any configured domain
      if (!origin) return callback(null, true);
      return callback(null, true);
    },
    credentials: true,
  })
);

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // generous limit for CBT test taking
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later' },
});

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/questions', apiLimiter, questionRoutes);
app.use('/api/exams', apiLimiter, examRoutes);
app.use('/api/admin', apiLimiter, adminRoutes);
app.use('/api/attempts', apiLimiter, attemptRoutes);
app.use('/api/integrity', apiLimiter, integrityRoutes);
app.use('/api/tests', apiLimiter, testsRoutes);

import { webhookDispatcher, verifyHmacSignature } from './services/webhookDispatcher.service';
import { ensureUploadDirs, getUploadDirs } from './services/questionImport.service';

app.post('/api/webhooks', apiLimiter, async (req, res) => {
  const secret = process.env.WEBHOOK_SECRET;
  if (secret) {
    const signature =
      (req.headers['x-signature-sha256'] as string) ||
      (req.headers['x-hub-signature-256'] as string) ||
      (req.headers['x-signature-256'] as string);

    if (!signature || !verifyHmacSignature(req.body, signature, secret)) {
      res.status(401).json({ error: 'Unauthorized: Invalid or missing HMAC signature' });
      return;
    }
  }

  try {
    const dispatchReport = await webhookDispatcher.dispatchAll(req.body);
    res.status(200).json({ status: 'ok', received: req.body, dispatchReport });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || 'Failed to dispatch webhooks' });
  }
});

// Static uploads serving (question diagrams & asset storage)
ensureUploadDirs();
app.use('/uploads', express.static(getUploadDirs().uploadsDir));

// Static assets & SPA fallback (serves built React frontend from client/dist)
const clientDistCandidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(process.cwd(), 'client/dist'),
  path.resolve(process.cwd(), '../client/dist'),
];
const clientDistPath = clientDistCandidates.find((p) => fs.existsSync(p));

if (clientDistPath) {
  app.use(express.static(clientDistPath, { dotfiles: 'allow' }));
  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  app.get(/^(?!\/(api|uploads)).*/, (_req, res) => {
    try {
      res.type('html').send(fs.readFileSync(indexHtmlPath, 'utf-8'));
    } catch {
      res.sendFile(indexHtmlPath, { dotfiles: 'allow' });
    }
  });
}

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT} (bound to ${HOST})`);
  });
}

export default app;
