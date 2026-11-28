import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import MathRenderer from '../../components/common/MathRenderer';
import { resolveCorrectAnswer } from '../../utils/questionImportHelpers';
import {
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Upload,
  FileJson,
  Check,
  AlertCircle,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Terminal,
  Code,
  ArrowLeft,
  RefreshCw,
  Layers,
  ShieldCheck,
  X,
  HelpCircle,
  Trash2,
  Sun,
  Moon,
  Image as ImageIcon,
  ExternalLink,
  SkipForward,
  AlertTriangle,
} from 'lucide-react';

interface QuestionItem {
  id?: string;
  text?: string;
  questionText?: string;
  latexQuestion?: string;
  question?: string;
  options?: any;
  latexOptions?: any;
  correctAnswer?: any;
  type?: string;
  questionType?: string;
  marks?: number;
  negativeMarks?: number;
  difficulty?: string;
  explanation?: string;
  solution?: string;
  detailedSolution?: string;
  answerExplanation?: string;
  solutionText?: string;
  sol?: string;
  subject?: string;
  subjectName?: string;
  chapter?: string;
  topic?: string;
  chapterName?: string;
  subTopic?: string;
  subjectId?: string;
  chapterId?: string;
  // Diagram and media fields
  hasDiagram?: boolean;
  diagramPath?: string | null;
  localImagePath?: string | null;
  imageUrl?: string | null;
  imagePath?: string | null;
  diagramUrl?: string | null;
  diagram?: string | null;
  optionDiagrams?: Record<string, string | null>;
  // Verification states
  verificationStatus?: 'pending' | 'passed' | 'flagged';
  flagReason?: string | null;
  modelUsed?: string;
}

interface RequestLogEntry {
  id: string;
  timestamp: string;
  batchIndex: number;
  rangeText: string;
  status: 'in-flight' | 'success' | 'error' | 'quota_cooldown';
  latencyMs?: number;
  modelUsed?: string;
  passedCount?: number;
  flaggedCount?: number;
  requestPayload: any;
  responseData?: any;
  errorMessage?: string;
}

interface QuotaCooldownState {
  active: boolean;
  secondsLeft: number;
  batchIndex: number;
  errorMsg?: string;
}

export const DevQuestionImporterPage: React.FC = () => {
  // Theme state for dark mode
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('cbt_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    }
    return 'light';
  });

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('cbt_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('cbt_theme', 'light');
    }
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Config & State
  const [batchSize, setBatchSize] = useState<number>(5);
  const [apiKeyOverride, setApiKeyOverride] = useState<string>('');
  const [showApiKeyInfo, setShowApiKeyInfo] = useState<boolean>(false);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('AUTO');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('AUTO');
  const [subjects, setSubjects] = useState<any[]>([]);

  // Processing states
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [activeBatchInfo, setActiveBatchInfo] = useState<string | null>(null);

  // Quota & Queue states
  const [quotaCooldown, setQuotaCooldown] = useState<QuotaCooldownState | null>(null);
  const [enlargedDiagram, setEnlargedDiagram] = useState<{ src: string; title: string } | null>(null);

  // Request Inspector Console state
  const [requestLogs, setRequestLogs] = useState<RequestLogEntry[]>([]);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [selectedLogForJson, setSelectedLogForJson] = useState<{ title: string; json: any } | null>(null);
  const [autoScrollConsole, setAutoScrollConsole] = useState<boolean>(true);
  const consoleBottomRef = useRef<HTMLDivElement>(null);

  // Pagination & Filtering
  const [filterTab, setFilterTab] = useState<'ALL' | 'PASSED' | 'FLAGGED'>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // File & Input State
  const [rawJsonInput, setRawJsonInput] = useState<string>('');
  const [uploadedFileInfo, setUploadedFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [isImportingVerified, setIsImportingVerified] = useState<boolean>(false);
  const [importProgressText, setImportProgressText] = useState<string>('');
  const [importSuccessModal, setImportSuccessModal] = useState<{ count: number } | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);
  const processingRef = useRef<{ isProcessing: boolean; isPaused: boolean }>({ isProcessing: false, isPaused: false });
  const questionsRef = useRef<QuestionItem[]>([]);
  const skipCurrentQuotaRef = useRef<boolean>(false);

  useEffect(() => {
    processingRef.current = { isProcessing, isPaused };
  }, [isProcessing, isPaused]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    if (autoScrollConsole && consoleBottomRef.current) {
      consoleBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [requestLogs, autoScrollConsole]);

  // Load subjects
  useEffect(() => {
    api.get('/questions/subjects')
      .then((res) => {
        setSubjects(res.data.subjects || []);
      })
      .catch((err) => console.error('Failed to load subjects:', err));
  }, []);

  const handleSubjectChange = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    if (subjectId === 'AUTO') {
      setSelectedChapterId('AUTO');
      return;
    }
    const sub = subjects.find((s) => s.id === subjectId);
    if (sub && sub.chapters && sub.chapters.length > 0) {
      setSelectedChapterId(sub.chapters[0].id);
    } else {
      setSelectedChapterId('');
    }
  };

  // Convert diagram paths to browser-renderable URLs
  const getDiagramUrl = (pathOrUrl?: string | null): string | null => {
    if (!pathOrUrl || typeof pathOrUrl !== 'string') return null;
    const trimmed = pathOrUrl.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('data:image/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    if (trimmed.startsWith('/uploads/')) {
      return trimmed;
    }

    return `/api/questions/diagram-asset?path=${encodeURIComponent(trimmed)}`;
  };

  // Helper to normalize option strings
  const normalizeOptionText = (val: any): string => {
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
      const candidate = val.latex ?? val.text ?? val.value;
      return candidate !== undefined && candidate !== null ? String(candidate) : '';
    }
    return String(val ?? '');
  };

  // Helper to parse JSON text or array
  const parseJsonToList = (content: string): QuestionItem[] => {
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      const fixed = content.replace(/,\s*([\]}])/g, '$1');
      parsed = JSON.parse(fixed);
    }

    let rawList: any[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && Array.isArray(parsed.questions)) {
      rawList = parsed.questions;
    } else if (parsed && typeof parsed === 'object') {
      const firstArrayKey = Object.keys(parsed).find((k) => Array.isArray(parsed[k]));
      if (firstArrayKey) {
        rawList = parsed[firstArrayKey];
      } else {
        rawList = [parsed];
      }
    }

    return rawList.map((q) => {
      const rawOpts = q.latexOptions && q.latexOptions.length > 0 ? q.latexOptions : q.options || [];
      const normalizedOptions: string[] = Array.isArray(rawOpts)
        ? rawOpts.map(normalizeOptionText)
        : typeof rawOpts === 'object' && rawOpts !== null
        ? Object.values(rawOpts).map(normalizeOptionText)
        : [];

      const rawExp =
        q.explanation ??
        q.solution ??
        q.detailedSolution ??
        q.answerExplanation ??
        q.solutionText ??
        q.sol ??
        undefined;

      const cleanExp =
        typeof rawExp === 'string' &&
        (rawExp.trim() === 'Verified via Gemini AI Auditor.' ||
          rawExp.trim() === 'Verified via Gemini AI Auditor' ||
          rawExp.trim().toLowerCase() === 'verified via gemini ai auditor.')
          ? undefined
          : rawExp;

      const rawDiagramSource =
        q.diagramPath ||
        q.diagramUrl ||
        q.diagram ||
        q.imagePath ||
        null;
      const hasActualDiagram =
        q.hasDiagram !== undefined ? Boolean(q.hasDiagram) : Boolean(rawDiagramSource);
      const diagramSource = hasActualDiagram ? (rawDiagramSource || (q.hasDiagram ? q.imageUrl : null)) : null;

      const rawOptsArray = Array.isArray(rawOpts)
        ? rawOpts
        : typeof rawOpts === 'object' && rawOpts !== null
        ? Object.values(rawOpts)
        : [];
      const resolvedAnswer = resolveCorrectAnswer(
        q,
        rawOptsArray,
        q.type || q.questionType || 'SINGLE_CHOICE'
      );

      return {
        ...q,
        subject: q.subject || q.subjectName,
        chapter: q.chapter || q.topic || q.chapterName,
        explanation: cleanExp,
        options: normalizedOptions,
        latexOptions: q.latexOptions || normalizedOptions,
        correctAnswer: resolvedAnswer !== undefined ? resolvedAnswer : q.correctAnswer,
        hasDiagram: hasActualDiagram,
        diagramPath: diagramSource,
        localImagePath: q.localImagePath || null,
        imageUrl: q.imageUrl || null,
      };
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        if (content) {
          const list = parseJsonToList(content);
          const formatted: QuestionItem[] = list.map((q) => ({
            ...q,
            verificationStatus: 'pending',
            flagReason: null,
          }));

          setQuestions(formatted);
          questionsRef.current = formatted;
          setCurrentIndex(0);
          setCurrentPage(1);
          setQuotaCooldown(null);
          processingRef.current = { isProcessing: false, isPaused: false };
          setIsProcessing(false);
          setIsPaused(false);
          setRawJsonInput('');
          setUploadedFileInfo({
            name: file.name,
            size: file.size,
          });
          setRequestLogs([]);
        }
      } catch (err: any) {
        alert('Failed to parse uploaded JSON file: ' + err.message);
      }
    };
    reader.readAsText(file);
  };

  const parseAndLoadJson = (jsonStr: string) => {
    try {
      const list = parseJsonToList(jsonStr);
      const formatted: QuestionItem[] = list.map((q) => ({
        ...q,
        verificationStatus: 'pending',
        flagReason: null,
      }));

      setQuestions(formatted);
      questionsRef.current = formatted;
      setCurrentIndex(0);
      setCurrentPage(1);
      setQuotaCooldown(null);
      processingRef.current = { isProcessing: false, isPaused: false };
      setIsProcessing(false);
      setIsPaused(false);
      setUploadedFileInfo(null);
      setRequestLogs([]);
    } catch (err: any) {
      alert('Invalid JSON format: ' + err.message);
    }
  };

  const handleLoadFromText = () => {
    if (!rawJsonInput.trim()) {
      alert('Please paste JSON or upload a file first.');
      return;
    }
    parseAndLoadJson(rawJsonInput);
  };

  // Start or Resume AI Verification Micro-batch Loop with Safe Quota Queuing
  const startVerification = async () => {
    if (questions.length === 0) {
      alert('No questions loaded to verify.');
      return;
    }

    let idx = currentIndex;
    if (idx >= questions.length) {
      idx = 0;
      setCurrentIndex(0);
    }

    processingRef.current = { isProcessing: true, isPaused: false };
    setIsProcessing(true);
    setIsPaused(false);
    setQuotaCooldown(null);

    const questionsSnapshot = questionsRef.current.length > 0 ? questionsRef.current : questions;

    while (idx < questionsSnapshot.length) {
      if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
        break;
      }

      const batchEnd = Math.min(idx + batchSize, questionsSnapshot.length);
      const batchRangeText = `#${idx + 1}–#${batchEnd}`;
      setActiveBatchInfo(`Auditing questions ${batchRangeText} via Gemini waterfall...`);

      const batch = questionsSnapshot.slice(idx, batchEnd);
      const payloadQuestions = batch.map((q) => ({
        text: q.text || q.questionText || q.latexQuestion || q.question || '',
        options: q.options || (Array.isArray(q.latexOptions) ? q.latexOptions.map(normalizeOptionText) : []),
        type: q.type || q.questionType || 'SINGLE_CHOICE',
        correctAnswer: q.correctAnswer,
        hasDiagram: Boolean(q.hasDiagram),
        ...(q.hasDiagram && q.diagramPath ? { diagramPath: q.diagramPath } : {}),
        ...(q.optionDiagrams && Object.keys(q.optionDiagrams).length > 0 ? { optionDiagrams: q.optionDiagrams } : {}),
      }));

      const requestPayload = {
        questions: payloadQuestions,
        apiKey: apiKeyOverride.trim() || undefined,
        apiKeyOverride: apiKeyOverride.trim() || undefined,
      };

      const logId = `req-${Date.now()}-${idx}`;
      const startTime = Date.now();

      // Push initial in-flight log entry
      setRequestLogs((prev) => [
        ...prev,
        {
          id: logId,
          timestamp: new Date().toLocaleTimeString(),
          batchIndex: Math.floor(idx / batchSize) + 1,
          rangeText: batchRangeText,
          status: 'in-flight',
          requestPayload,
        },
      ]);

      let batchSuccess = false;

      try {
        const res = await api.post('/questions/ai-verify-batch', requestPayload, {
          timeout: 45000,
        });

        const elapsedMs = Date.now() - startTime;

        if (!processingRef.current.isProcessing && !processingRef.current.isPaused) {
          setRequestLogs((prev) =>
            prev.map((log) =>
              log.id === logId
                ? { ...log, status: 'error', latencyMs: elapsedMs, errorMessage: 'Cancelled by user' }
                : log
            )
          );
          break;
        }

        const results = res.data.results || [];
        const isQuotaHit =
          res.data.quotaExceeded ||
          results.some(
            (r: any) =>
              r.quotaExceeded ||
              (r.reason &&
                (r.reason.toLowerCase().includes('quota exceeded') ||
                  r.reason.toLowerCase().includes('resource_exhausted') ||
                  r.reason.includes('429')))
          );

        if (isQuotaHit) {
          // Quota was exceeded! Do NOT mark questions flagged.
          // Keep questions pending and queue this batch for retry.
          const currentBatchNum = Math.floor(idx / batchSize) + 1;
          const totalBatches = Math.ceil(questionsSnapshot.length / batchSize);

          setRequestLogs((prev) =>
            prev.map((log) =>
              log.id === logId
                ? {
                    ...log,
                    status: 'quota_cooldown',
                    latencyMs: elapsedMs,
                    errorMessage: '429 Quota Exceeded (Queued for Retry)',
                    responseData: res.data,
                  }
                : log
            )
          );

          setQuotaCooldown({
            active: true,
            secondsLeft: 20,
            batchIndex: idx,
            errorMsg: `Gemini API quota exceeded on Batch #${currentBatchNum} of ${totalBatches}. Batch is queued next for retry.`,
          });

          // Wait with live countdown
          let seconds = 20;
          while (seconds > 0) {
            if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
              break;
            }
            if (skipCurrentQuotaRef.current) {
              skipCurrentQuotaRef.current = false;
              break;
            }
            await new Promise((r) => setTimeout(r, 1000));
            seconds--;
            if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
              break;
            }
            setQuotaCooldown((prev) => (prev ? { ...prev, secondsLeft: seconds } : null));
          }

          if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
            break;
          }

          setQuotaCooldown(null);
          // Retry the exact same batch without advancing idx
          continue;
        }

        // Successfully verified without quota errors
        setQuotaCooldown(null);
        const passedInBatch = results.filter((r: any) => r.status === 'passed').length;
        const flaggedInBatch = results.filter((r: any) => r.status === 'flagged').length;
        const usedModel = results[0]?.modelUsed || 'gemini-3.1-flash-lite';

        setRequestLogs((prev) =>
          prev.map((log) =>
            log.id === logId
              ? {
                  ...log,
                  status: 'success',
                  latencyMs: elapsedMs,
                  modelUsed: usedModel,
                  passedCount: passedInBatch,
                  flaggedCount: flaggedInBatch,
                  responseData: res.data,
                }
              : log
          )
        );

        setQuestions((prev) => {
          const updated = [...prev];
          results.forEach((r: any) => {
            const absoluteIdx = idx + r.questionIndex;
            if (updated[absoluteIdx]) {
              updated[absoluteIdx] = {
                ...updated[absoluteIdx],
                verificationStatus: r.status,
                flagReason: r.reason,
                modelUsed: r.modelUsed,
              };
            }
          });
          return updated;
        });

        batchSuccess = true;
      } catch (err: any) {
        const elapsedMs = Date.now() - startTime;
        const errStatus = err.response?.status;
        const errorMsg = String(err.response?.data?.error || err.message || 'AI Verification request failed');
        const isQuotaHit =
          errStatus === 429 ||
          errorMsg.toLowerCase().includes('quota') ||
          errorMsg.toLowerCase().includes('resource_exhausted') ||
          errorMsg.includes('429');

        if (isQuotaHit) {
          // HTTP 429: Queue batch rather than marking flagged!
          const currentBatchNum = Math.floor(idx / batchSize) + 1;
          const totalBatches = Math.ceil(questionsSnapshot.length / batchSize);

          setRequestLogs((prev) =>
            prev.map((log) =>
              log.id === logId
                ? {
                    ...log,
                    status: 'quota_cooldown',
                    latencyMs: elapsedMs,
                    errorMessage: 'Rate limit hit (429). Batch is queued for retry.',
                    responseData: err.response?.data,
                  }
                : log
            )
          );

          setQuotaCooldown({
            active: true,
            secondsLeft: 20,
            batchIndex: idx,
            errorMsg: `Rate limit hit on Batch #${currentBatchNum} of ${totalBatches}. Batch is queued next for retry.`,
          });

          let seconds = 20;
          while (seconds > 0) {
            if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
              break;
            }
            if (skipCurrentQuotaRef.current) {
              skipCurrentQuotaRef.current = false;
              break;
            }
            await new Promise((r) => setTimeout(r, 1000));
            seconds--;
            if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
              break;
            }
            setQuotaCooldown((prev) => (prev ? { ...prev, secondsLeft: seconds } : null));
          }

          if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
            break;
          }

          setQuotaCooldown(null);
          // Retry current batch
          continue;
        }

        // Non-quota failure: mark batch as flagged
        setQuotaCooldown(null);
        setRequestLogs((prev) =>
          prev.map((log) =>
            log.id === logId
              ? {
                  ...log,
                  status: 'error',
                  latencyMs: elapsedMs,
                  errorMessage: errorMsg,
                  responseData: err.response?.data,
                }
              : log
          )
        );

        if (!processingRef.current.isProcessing && !processingRef.current.isPaused) {
          break;
        }

        console.error('Batch verification error:', err);
        setQuestions((prev) => {
          const updated = [...prev];
          for (let i = idx; i < batchEnd; i++) {
            if (updated[i].verificationStatus === 'pending') {
              updated[i] = {
                ...updated[i],
                verificationStatus: 'flagged',
                flagReason: errorMsg,
              };
            }
          }
          return updated;
        });
        batchSuccess = true;
      }

      if (batchSuccess) {
        idx += batchSize;
        setCurrentIndex(idx);
      }

      if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
        break;
      }

      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    setActiveBatchInfo(null);

    if (idx >= questionsSnapshot.length) {
      processingRef.current = { isProcessing: false, isPaused: false };
      setIsProcessing(false);
      setIsPaused(false);
      setQuotaCooldown(null);
    } else if (processingRef.current.isPaused) {
      processingRef.current = { isProcessing: false, isPaused: true };
      setIsProcessing(false);
      setIsPaused(true);
    } else if (!processingRef.current.isProcessing) {
      processingRef.current = { isProcessing: false, isPaused: false };
      setIsProcessing(false);
      setIsPaused(false);
    }
  };

  const handlePause = () => {
    processingRef.current = { isProcessing: false, isPaused: true };
    setIsPaused(true);
    setIsProcessing(false);
    setActiveBatchInfo('Verification paused by user');
  };

  const handleReset = () => {
    processingRef.current = { isProcessing: false, isPaused: false };
    setIsProcessing(false);
    setIsPaused(false);
    setQuotaCooldown(null);
    setCurrentIndex(0);
    setActiveBatchInfo(null);
    setQuestions((prev) =>
      prev.map((q) => ({
        ...q,
        verificationStatus: 'pending',
        flagReason: null,
        modelUsed: undefined,
      }))
    );
  };

  const handleRetryQuotaImmediately = () => {
    skipCurrentQuotaRef.current = true;
  };

  const handleSkipQuotaBatch = () => {
    setQuotaCooldown(null);
    const nextIdx = Math.min(currentIndex + batchSize, questions.length);
    setCurrentIndex(nextIdx);
    skipCurrentQuotaRef.current = true;
  };

  // Import verified questions with clean solutions & diagram handling
  const handleImportVerified = async () => {
    const passedQuestions = questions.filter((q) => q.verificationStatus === 'passed');
    if (passedQuestions.length === 0) {
      alert('No passed questions available to import.');
      return;
    }

    setIsImportingVerified(true);
    setImportProgressText(`Importing 0 of ${passedQuestions.length}...`);

    try {
      const payloadList = passedQuestions.map((q) => {
        let finalSubjectId = selectedSubjectId !== 'AUTO' ? selectedSubjectId : undefined;
        let finalChapterId = selectedChapterId !== 'AUTO' ? selectedChapterId : undefined;

        if (!finalSubjectId && q.subject) {
          const match = subjects.find(
            (s) => s.name.toLowerCase() === q.subject?.toLowerCase()
          );
          if (match) finalSubjectId = match.id;
        }

        const rawExplanation = q.explanation;
        const cleanedExplanation =
          typeof rawExplanation === 'string' &&
          (rawExplanation.trim() === 'Verified via Gemini AI Auditor.' ||
            rawExplanation.trim() === 'Verified via Gemini AI Auditor' ||
            rawExplanation.trim().toLowerCase() === 'verified via gemini ai auditor.')
            ? undefined
            : rawExplanation;

        return {
          subjectId: finalSubjectId,
          chapterId: finalChapterId,
          subject: q.subject,
          chapter: q.chapter,
          type: q.type || q.questionType || 'SINGLE_CHOICE',
          text: q.text || q.questionText || q.latexQuestion || q.question || '',
          options: q.options || (Array.isArray(q.latexOptions) ? q.latexOptions.map(normalizeOptionText) : ['Option A', 'Option B', 'Option C', 'Option D']),
          correctAnswer: q.correctAnswer !== undefined ? q.correctAnswer : 0,
          correctOptions: (q as any).correctOptions,
          marks: q.marks || 4,
          negativeMarks: q.negativeMarks || 1,
          difficulty: q.difficulty || 'MEDIUM',
          explanation: cleanedExplanation,
          diagramPath: q.hasDiagram ? (q.diagramPath || undefined) : undefined,
          hasDiagram: Boolean(q.hasDiagram),
          optionDiagrams: q.optionDiagrams,
          latexOptions: q.latexOptions,
        };
      });

      const IMPORT_CHUNK_SIZE = 50;
      let totalImported = 0;

      for (let i = 0; i < payloadList.length; i += IMPORT_CHUNK_SIZE) {
        const chunk = payloadList.slice(i, i + IMPORT_CHUNK_SIZE);
        setImportProgressText(
          `Importing ${Math.min(i + chunk.length, payloadList.length)} of ${payloadList.length}...`
        );
        const res = await api.post('/questions/import-verified', {
          questions: chunk,
        });
        totalImported += res.data.imported ?? res.data.count ?? 0;
      }

      setImportSuccessModal({ count: totalImported });
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to import verified questions');
    } finally {
      setIsImportingVerified(false);
      setImportProgressText('');
    }
  };

  const handleExportFlagged = () => {
    const flaggedQuestions = questions.filter((q) => q.verificationStatus === 'flagged');
    if (flaggedQuestions.length === 0) {
      alert('No flagged questions to export.');
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dataStr =
      'data:text/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify(flaggedQuestions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `flagged_questions_${timestamp}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Stats
  const totalCount = questions.length;
  const processedCount = questions.filter(
    (q) => q.verificationStatus === 'passed' || q.verificationStatus === 'flagged'
  ).length;
  const passedCount = questions.filter((q) => q.verificationStatus === 'passed').length;
  const flaggedCount = questions.filter((q) => q.verificationStatus === 'flagged').length;
  const pendingCount = questions.filter((q) => !q.verificationStatus || q.verificationStatus === 'pending').length;
  const progressPercent = totalCount > 0 ? Math.round((processedCount / totalCount) * 100) : 0;

  const displayedQuestions = questions.filter((q) => {
    if (filterTab === 'PASSED') return q.verificationStatus === 'passed';
    if (filterTab === 'FLAGGED') return q.verificationStatus === 'flagged';
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(displayedQuestions.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQuestions = displayedQuestions.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans transition-colors duration-150 text-slate-900 dark:text-[#E6E8EC]">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-gray-200 dark:border-[#2E3440] gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Link
              to="/admin/questions"
              className="inline-flex items-center text-xs font-mono text-slate-500 hover:text-slate-800 dark:text-[#8B949E] dark:hover:text-[#F0F6FC] transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Question Bank
            </Link>
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-[#F0F6FC] mt-1 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-purple-600 dark:text-[#BC8CFF]" />
            <span>AI Question Importer & Live Request Inspector</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#8B949E] mt-0.5">
            Bulk audit extracted question banks using Gemini models with live diagram preview and real-time outbound payload monitoring.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded text-xs font-mono border transition bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 dark:bg-[#161B22] dark:hover:bg-[#21262D] dark:text-[#C88A2D] dark:border-[#2E3440] cursor-pointer"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>LIGHT</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" />
                <span>DARK</span>
              </>
            )}
          </button>

          {questions.length > 0 && (
            <>
              <button
                onClick={handleExportFlagged}
                disabled={flaggedCount === 0}
                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:hover:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700 text-xs font-semibold px-3 py-1.5 rounded border transition disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Flagged ({flaggedCount})</span>
              </button>
              <button
                onClick={handleImportVerified}
                disabled={passedCount === 0 || isImportingVerified}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-[#236B47] dark:hover:bg-[#1E5B3D] text-xs font-semibold px-3.5 py-1.5 rounded transition shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isImportingVerified ? (importProgressText || 'Importing...') : `Import All Passed (${passedCount})`}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quota Cooldown & Queue Alert Banner */}
      {quotaCooldown && (
        <div className="p-4 rounded-lg border border-amber-300 bg-amber-50/90 dark:bg-amber-950/40 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 transition-all animate-tech-pulse">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-300 mt-0.5">
                <Clock className="w-4 h-4 animate-spin" />
              </div>
              <div>
                <div className="font-bold text-sm text-amber-950 dark:text-amber-100 flex items-center gap-2">
                  <span>Gemini API Quota Exceeded (429)</span>
                  <span className="font-mono text-xs px-2 py-0.5 bg-amber-200/70 dark:bg-amber-900/60 rounded">
                    Batch #{Math.floor(quotaCooldown.batchIndex / batchSize) + 1} Queued
                  </span>
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                  Questions are safely kept in the queue rather than flagged. Retrying in{' '}
                  <span className="font-mono font-bold text-amber-950 dark:text-amber-100">{quotaCooldown.secondsLeft}s</span>...
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRetryQuotaImmediately}
                className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-3 py-1.5 rounded transition shadow-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Now</span>
              </button>
              <button
                type="button"
                onClick={handleSkipQuotaBatch}
                className="inline-flex items-center gap-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 dark:bg-[#21262D] dark:hover:bg-[#30363D] dark:text-[#C9D1D9] text-xs font-semibold px-3 py-1.5 rounded transition cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip Batch</span>
              </button>
              <button
                type="button"
                onClick={handlePause}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-[#161B22] dark:hover:bg-[#21262D] dark:text-[#C9D1D9] border border-slate-300 dark:border-[#2E3440] text-xs font-semibold px-3 py-1.5 rounded transition cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 1 & Step 2 Setup Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Step 1: Input JSON */}
        <div className="lg:col-span-2 bg-white dark:bg-[#161B22] rounded-lg border border-gray-200 dark:border-[#2E3440] p-5 shadow-xs space-y-4 transition-colors">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-[#F0F6FC] flex items-center gap-2">
              <FileJson className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Step 1: Input Question JSON (File or Paste)</span>
            </h2>
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".json"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 dark:bg-[#21262D] dark:hover:bg-[#30363D] dark:text-[#C9D1D9] dark:border-[#30363D] text-xs font-semibold px-2.5 py-1.5 rounded border transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .json</span>
              </button>
            </div>
          </div>

          {uploadedFileInfo ? (
            <div className="flex items-center justify-between p-4 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded text-xs text-blue-900 dark:text-blue-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-lg flex items-center justify-center shrink-0">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-[#F0F6FC]">{uploadedFileInfo.name}</div>
                  <div className="text-slate-500 dark:text-[#8B949E] text-[11px] mt-0.5">
                    Size: {(uploadedFileInfo.size / 1024).toFixed(1)} KB • {questions.length} questions loaded
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setUploadedFileInfo(null);
                  setQuestions([]);
                  questionsRef.current = [];
                  setCurrentIndex(0);
                  setQuotaCooldown(null);
                  setRequestLogs([]);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-xs text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                rows={4}
                value={rawJsonInput}
                onChange={(e) => setRawJsonInput(e.target.value)}
                placeholder='Paste raw JSON array of questions here... e.g. [{"question": "...", "options": [...]}]'
                className="w-full border border-gray-300 dark:border-[#2E3440] bg-slate-50 dark:bg-[#0E1117] text-slate-900 dark:text-[#F0F6FC] rounded p-3 font-mono text-[11px] focus:ring-1 focus:ring-blue-600 focus:outline-hidden placeholder:text-slate-400 dark:placeholder:text-[#6E7681]"
              />
              <button
                onClick={handleLoadFromText}
                className="bg-slate-900 hover:bg-slate-800 dark:bg-[#1F6FEB] dark:hover:bg-[#388BFD] text-white text-xs font-semibold px-3 py-1.5 rounded transition shadow-xs cursor-pointer"
              >
                Load Questions
              </button>
            </div>
          )}
        </div>

        {/* Step 2: Settings */}
        <div className="bg-white dark:bg-[#161B22] rounded-lg border border-gray-200 dark:border-[#2E3440] p-5 shadow-xs space-y-4 transition-colors">
          <h2 className="text-sm font-bold text-slate-900 dark:text-[#F0F6FC] flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-600 dark:text-[#C88A2D]" />
            <span>Step 2: Engine & Target Settings</span>
          </h2>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700 dark:text-[#C9D1D9] flex items-center gap-1">
                  <span>Gemini API Key Override</span>
                  <button
                    onClick={() => setShowApiKeyInfo(!showApiKeyInfo)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-[#F0F6FC]"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </label>
                <span className="text-[10px] text-slate-400 dark:text-[#8B949E] font-mono">Optional</span>
              </div>
              <input
                type="password"
                value={apiKeyOverride}
                onChange={(e) => setApiKeyOverride(e.target.value)}
                placeholder="Defaults to server env key"
                className="w-full text-xs p-2 bg-slate-50 dark:bg-[#0E1117] border border-slate-300 dark:border-[#2E3440] text-slate-900 dark:text-[#F0F6FC] rounded focus:ring-1 focus:ring-blue-500 focus:outline-hidden placeholder:text-slate-400 dark:placeholder:text-[#6E7681]"
              />
              {showApiKeyInfo && (
                <p className="text-[11px] text-slate-600 dark:text-[#C9D1D9] mt-1 bg-amber-50 dark:bg-amber-950/30 p-2 rounded border border-amber-200 dark:border-amber-900">
                  If left blank, the server uses its environment key with the prioritized model waterfall (<code className="font-mono text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1 rounded">gemini-3.8-flash</code> cascaded down to <code className="font-mono text-[10px] bg-amber-100 dark:bg-amber-900/60 px-1 rounded">gemini-3.1-flash-lite</code>).
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#C9D1D9] mb-1">Target Subject</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full text-xs p-2 bg-slate-50 dark:bg-[#0E1117] border border-slate-300 dark:border-[#2E3440] text-slate-900 dark:text-[#F0F6FC] rounded focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              >
                <option value="AUTO">✨ Auto-detect from JSON per question (Recommended)</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.code})
                  </option>
                ))}
              </select>
            </div>

            {selectedSubjectId !== 'AUTO' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#C9D1D9] mb-1">Target Chapter</label>
                <select
                  value={selectedChapterId}
                  onChange={(e) => setSelectedChapterId(e.target.value)}
                  className="w-full text-xs p-2 bg-slate-50 dark:bg-[#0E1117] border border-slate-300 dark:border-[#2E3440] text-slate-900 dark:text-[#F0F6FC] rounded focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                >
                  <option value="">-- No specific chapter --</option>
                  {subjects
                    .find((s) => s.id === selectedSubjectId)
                    ?.chapters?.map((ch: any) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-[#C9D1D9] mb-1">Micro-batch Size (5-10)</label>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-full text-xs p-2 bg-slate-50 dark:bg-[#0E1117] border border-slate-300 dark:border-[#2E3440] text-slate-900 dark:text-[#F0F6FC] rounded focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
              >
                <option value={5}>5 questions / batch</option>
                <option value={8}>8 questions / batch</option>
                <option value={10}>10 questions / batch</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Step 3: Micro-Batch Verification Runner */}
      {questions.length > 0 && (
        <div className="bg-white dark:bg-[#161B22] rounded-lg border border-gray-200 dark:border-[#2E3440] p-5 shadow-xs space-y-4 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-[#F0F6FC] flex items-center gap-2">
                <Play className="w-4 h-4 text-purple-600 dark:text-[#BC8CFF]" />
                <span>Step 3: Verification Control Runner</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#8B949E] mt-0.5">
                {activeBatchInfo || 'Ready to audit questions via Gemini API waterfall.'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!isProcessing && !isPaused && (
                <button
                  onClick={startVerification}
                  className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 dark:bg-[#8957E5] dark:hover:bg-[#9E6DF7] text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Verification</span>
                </button>
              )}

              {isProcessing && (
                <button
                  onClick={handlePause}
                  className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 dark:bg-[#C88A2D] dark:hover:bg-[#D99B3E] text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
              )}

              {isPaused && (
                <button
                  onClick={startVerification}
                  className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 dark:bg-[#8957E5] dark:hover:bg-[#9E6DF7] text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
              )}

              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 dark:bg-[#21262D] dark:hover:bg-[#30363D] dark:text-[#C9D1D9] dark:border-[#30363D] text-xs font-semibold px-3 py-2 rounded border transition cursor-pointer"
                title="Reset verification state"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Progress Bar & Counters */}
          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700 dark:text-[#C9D1D9] font-semibold">
                Progress: {processedCount} / {totalCount} ({progressPercent}%)
              </span>
              <div className="flex items-center space-x-3">
                <span className="text-emerald-600 dark:text-[#3FB950] font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passed: {passedCount}
                </span>
                <span className="text-amber-600 dark:text-[#C88A2D] font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Flagged: {flaggedCount}
                </span>
                <span className="text-slate-400 dark:text-[#8B949E] font-semibold">
                  Pending: {pendingCount}
                </span>
              </div>
            </div>

            <div className="w-full bg-slate-100 dark:bg-[#0E1117] rounded-full h-2.5 overflow-hidden border border-slate-200 dark:border-[#2E3440]">
              <div
                className="bg-purple-600 dark:bg-[#8957E5] h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* Live Request Inspector Terminal */}
      {requestLogs.length > 0 && (
        <div className="bg-slate-950 text-slate-200 rounded-lg border border-slate-800 shadow-md font-mono text-xs overflow-hidden">
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-slate-200">Live Request Inspector</span>
              <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded">
                {requestLogs.length} batches dispatched
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <label className="flex items-center space-x-1.5 text-[11px] text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoScrollConsole}
                  onChange={(e) => setAutoScrollConsole(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-700 text-emerald-500 focus:ring-0"
                />
                <span>Auto-scroll</span>
              </label>
              <button
                onClick={() => setRequestLogs([])}
                className="text-slate-400 hover:text-slate-200 text-[10px] hover:underline"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="p-3 max-h-72 overflow-y-auto space-y-2">
            {requestLogs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              return (
                <div
                  key={log.id}
                  className="p-2.5 rounded bg-slate-900/90 border border-slate-800/80 hover:border-slate-700 transition space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span className="text-slate-500">[{log.timestamp}]</span>
                      <span className="font-bold text-slate-200">
                        Batch #{log.batchIndex} ({log.rangeText})
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {log.status === 'in-flight' && (
                        <span className="flex items-center gap-1 text-amber-400">
                          <Clock className="w-3 h-3 animate-spin" /> In Flight
                        </span>
                      )}
                      {log.status === 'quota_cooldown' && (
                        <span className="flex items-center gap-1 text-amber-300 bg-amber-950/70 px-2 py-0.5 rounded border border-amber-800">
                          <AlertTriangle className="w-3 h-3" /> 429 Queued
                        </span>
                      )}
                      {log.status === 'success' && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3 h-3" /> {log.latencyMs}ms
                        </span>
                      )}
                      {log.status === 'error' && (
                        <span className="flex items-center gap-1 text-rose-400">
                          <AlertCircle className="w-3 h-3" /> Failed ({log.latencyMs}ms)
                        </span>
                      )}

                      <button
                        onClick={() =>
                          setSelectedLogForJson({
                            title: `Batch #${log.batchIndex} Outbound Payload`,
                            json: log.requestPayload,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] flex items-center gap-1"
                      >
                        <Code className="w-3 h-3" />
                        <span>Payload</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-slate-800/80 text-[11px] space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-400">
                        <div>
                          Model: <span className="text-slate-200">{log.modelUsed || 'Cascade'}</span>
                        </div>
                        <div>
                          Passed: <span className="text-emerald-400">{log.passedCount ?? 0}</span>
                        </div>
                        <div>
                          Flagged: <span className="text-rose-400">{log.flaggedCount ?? 0}</span>
                        </div>
                        <div>
                          Latency: <span className="text-slate-200">{log.latencyMs ? `${log.latencyMs}ms` : '—'}</span>
                        </div>
                      </div>

                      {log.errorMessage && (
                        <div className="p-2 bg-rose-950/50 border border-rose-900 rounded text-rose-300 text-[10px]">
                          Error: {log.errorMessage}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={consoleBottomRef} />
          </div>
        </div>
      )}

      {/* Step 4: Questions Review Cards & Diagrams */}
      {questions.length > 0 && (
        <div className="bg-white dark:bg-[#161B22] rounded-lg border border-gray-200 dark:border-[#2E3440] shadow-xs overflow-hidden transition-colors">
          <div className="p-4 border-b border-gray-200 dark:border-[#2E3440] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center space-x-1 border border-gray-200 dark:border-[#2E3440] p-0.5 rounded bg-slate-50 dark:bg-[#0E1117]">
              <button
                onClick={() => {
                  setFilterTab('ALL');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                  filterTab === 'ALL'
                    ? 'bg-white dark:bg-[#21262D] text-slate-900 dark:text-[#F0F6FC] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8B949E] dark:hover:text-[#F0F6FC]'
                }`}
              >
                All ({totalCount})
              </button>
              <button
                onClick={() => {
                  setFilterTab('PASSED');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                  filterTab === 'PASSED'
                    ? 'bg-white dark:bg-[#21262D] text-emerald-700 dark:text-[#3FB950] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8B949E] dark:hover:text-[#F0F6FC]'
                }`}
              >
                Passed ({passedCount})
              </button>
              <button
                onClick={() => {
                  setFilterTab('FLAGGED');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded transition cursor-pointer ${
                  filterTab === 'FLAGGED'
                    ? 'bg-white dark:bg-[#21262D] text-rose-700 dark:text-[#C88A2D] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8B949E] dark:hover:text-[#F0F6FC]'
                }`}
              >
                Flagged ({flaggedCount})
              </button>
            </div>

            <div className="text-xs text-slate-500 dark:text-[#8B949E] font-mono">
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, displayedQuestions.length)} of {displayedQuestions.length}
            </div>
          </div>

          {/* Question List */}
          <div className="divide-y divide-gray-100 dark:divide-[#2E3440]">
            {displayedQuestions.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-[#8B949E] text-xs">
                No questions match the current filter.
              </div>
            ) : (
              paginatedQuestions.map((q, localIdx) => {
                const globalIdx = (safePage - 1) * pageSize + localIdx;
                const qText = q.text || q.questionText || q.latexQuestion || q.question || '';
                const qType = q.type || q.questionType || 'SINGLE_CHOICE';

                const diagramPathCandidate = q.hasDiagram
                  ? q.diagramPath ||
                    (q as any).diagramUrl ||
                    (q as any).diagram ||
                    (q as any).imagePath ||
                    q.imageUrl ||
                    null
                  : null;
                const diagramSrc = getDiagramUrl(diagramPathCandidate);

                return (
                  <div key={globalIdx} className="p-5 hover:bg-slate-50/50 dark:hover:bg-[#1C2128]/50 transition space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#21262D] dark:text-[#C9D1D9] dark:border-[#30363D] px-2 py-0.5 rounded border">
                          #{globalIdx + 1}
                        </span>
                        <span className="font-mono text-[10px] uppercase bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900 px-2 py-0.5 rounded border">
                          {qType}
                        </span>
                        {q.subject ? (
                          <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded border">
                            {q.subject}
                          </span>
                        ) : selectedSubjectId !== 'AUTO' ? (
                          <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900 px-2 py-0.5 rounded border">
                            {subjects.find((s) => s.id === selectedSubjectId)?.name || 'General'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#21262D] dark:text-[#8B949E] dark:border-[#30363D] px-2 py-0.5 rounded border">
                            General
                          </span>
                        )}
                        {q.chapter && (
                          <span className="text-[10px] text-slate-600 dark:text-[#8B949E] font-medium bg-slate-100 dark:bg-[#21262D] px-2 py-0.5 rounded">
                            • {q.chapter}
                          </span>
                        )}
                        {q.difficulty && (
                          <span className="font-mono text-[10px] uppercase bg-slate-100 text-slate-600 border-slate-200 dark:bg-[#21262D] dark:text-[#8B949E] dark:border-[#30363D] px-2 py-0.5 rounded border">
                            {q.difficulty}
                          </span>
                        )}
                        {q.hasDiagram && (
                          <span className="font-mono text-[10px] uppercase bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-900 px-2 py-0.5 rounded border flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            Diagram
                          </span>
                        )}
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0 flex items-center space-x-2">
                        {q.verificationStatus === 'passed' && (
                          <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600 dark:text-emerald-400" />
                            Passed
                            {q.modelUsed && (
                              <span className="ml-1 text-[10px] font-mono opacity-80">
                                ({q.modelUsed})
                              </span>
                            )}
                          </span>
                        )}

                        {q.verificationStatus === 'flagged' && (
                          <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800" title={q.flagReason || undefined}>
                            <AlertCircle className="w-3.5 h-3.5 mr-1 text-rose-600 dark:text-rose-400" />
                            Flagged
                          </span>
                        )}

                        {(!q.verificationStatus || q.verificationStatus === 'pending') && (
                          <span className="inline-flex items-center text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-300 dark:bg-[#21262D] dark:text-[#8B949E] dark:border-[#30363D]">
                            <Clock className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            Pending
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Flag Reason Alert */}
                    {q.verificationStatus === 'flagged' && q.flagReason && (
                      <div className="p-2.5 bg-rose-50 border-l-2 border-rose-500 dark:bg-rose-950/30 dark:border-rose-800/80 rounded text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold">Auditor Reason: </span>
                          <span>{q.flagReason}</span>
                        </div>
                      </div>
                    )}

                    {/* Question Text */}
                    <div className="text-sm font-medium text-slate-900 dark:text-[#F0F6FC] leading-relaxed">
                      <MathRenderer content={qText} />
                    </div>

                    {/* Extracted Diagram Display */}
                    {diagramSrc && (
                      <div className="my-3 p-3 bg-slate-50 dark:bg-[#1C2128] border border-slate-200 dark:border-[#2E3440] rounded-lg">
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-[#2E3440] text-[11px] font-mono text-slate-500 dark:text-[#8B949E]">
                          <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-[#C9D1D9]">
                            <ImageIcon className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                            Extracted Diagram
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[220px]" title={diagramPathCandidate || 'Diagram'}>
                              {diagramPathCandidate ? diagramPathCandidate.split(/[\\/]/).pop() : 'Figure'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setEnlargedDiagram({ src: diagramSrc, title: `Question #${globalIdx + 1} Diagram` })}
                              className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 p-0.5 cursor-pointer"
                              title="Enlarge Diagram"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        <div className="flex justify-center bg-white dark:bg-[#0E1117] rounded p-2 border border-slate-200 dark:border-[#21262D]">
                          <img
                            src={diagramSrc}
                            alt={`Question #${globalIdx + 1} Diagram`}
                            className="max-h-72 max-w-full object-contain rounded cursor-pointer hover:opacity-95 transition"
                            loading="lazy"
                            onClick={() => setEnlargedDiagram({ src: diagramSrc, title: `Question #${globalIdx + 1} Diagram` })}
                            onError={(e) => {
                              const fallbackUrl = q.imageUrl && q.imageUrl !== diagramSrc ? getDiagramUrl(q.imageUrl) : null;
                              if (fallbackUrl && e.currentTarget.src !== fallbackUrl) {
                                e.currentTarget.src = fallbackUrl;
                              } else {
                                e.currentTarget.style.display = 'none';
                                const parent = e.currentTarget.parentElement;
                                if (parent && !parent.querySelector('.diagram-error-msg')) {
                                  const errDiv = document.createElement('div');
                                  errDiv.className = 'diagram-error-msg text-xs text-amber-600 dark:text-amber-400 p-2 font-mono flex items-center gap-1.5';
                                  errDiv.innerText = `Diagram file could not be rendered (${diagramPathCandidate || 'Asset missing'})`;
                                  parent.appendChild(errDiv);
                                }
                              }
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* MCQ Options */}
                    {q.options && Array.isArray(q.options) && q.options.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                        {q.options.map((opt: any, optIdx: number) => {
                          const isCorrect =
                            qType === 'SINGLE_CHOICE'
                              ? Number(q.correctAnswer) === optIdx
                              : Array.isArray(q.correctAnswer) && q.correctAnswer.includes(optIdx);

                          const optDiagCandidate =
                            (opt as any)?.diagramPath ||
                            (q as any)?.optionDiagrams?.[optIdx] ||
                            (q as any)?.optionDiagrams?.[String(optIdx + 1)] ||
                            (q as any)?.latexOptions?.[optIdx]?.diagramPath;
                          const optDiagSrc = getDiagramUrl(optDiagCandidate);

                          return (
                            <div
                              key={optIdx}
                              className={`p-2.5 rounded text-xs flex flex-col gap-1.5 border transition ${
                                isCorrect
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300 font-medium'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-[#161B22] dark:border-[#2E3440] dark:text-[#C9D1D9]'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <span className={`font-mono font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                  isCorrect
                                    ? 'bg-emerald-600 dark:bg-[#236B47] text-white'
                                    : 'bg-slate-200 dark:bg-[#21262D] text-slate-700 dark:text-[#C9D1D9]'
                                }`}>
                                  {String.fromCharCode(65 + optIdx)}
                                </span>
                                <div className="flex-1 mt-0.5 leading-normal">
                                  <MathRenderer content={String(opt)} />
                                </div>
                                {isCorrect && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#3FB950] shrink-0 mt-0.5" />
                                )}
                              </div>

                              {optDiagSrc && (
                                <div className="mt-1 flex justify-center bg-white dark:bg-[#0E1117] p-1.5 rounded border border-slate-200 dark:border-[#2E3440]">
                                  <img
                                    src={optDiagSrc}
                                    alt={`Option ${String.fromCharCode(65 + optIdx)} Diagram`}
                                    className="max-h-36 max-w-full object-contain rounded cursor-pointer"
                                    loading="lazy"
                                    onClick={() => setEnlargedDiagram({ src: optDiagSrc, title: `Option ${String.fromCharCode(65 + optIdx)} Diagram` })}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Numerical Answer Preview */}
                    {(qType === 'NUMERICAL' || qType === 'INTEGER' || qType === 'NUMERIC') && q.correctAnswer !== undefined && (
                      <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded text-xs text-emerald-900 dark:text-emerald-300">
                        <span className="font-semibold">Correct Numerical Answer: </span>
                        <span className="font-mono font-bold">{String(q.correctAnswer)}</span>
                      </div>
                    )}

                    {/* Explanation Preview */}
                    {q.explanation && (
                      <div className="p-2.5 bg-slate-50 dark:bg-[#1C2128] border-l-2 border-blue-500 rounded text-xs text-slate-700 dark:text-[#C9D1D9]">
                        <span className="font-semibold text-slate-900 dark:text-[#F0F6FC]">Explanation: </span>
                        <MathRenderer content={q.explanation} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="p-4 border-t border-gray-200 dark:border-[#2E3440] flex items-center justify-between text-xs font-mono">
              <button
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={safePage === 1}
                className="px-3 py-1.5 border border-gray-300 dark:border-[#30363D] rounded text-slate-700 dark:text-[#C9D1D9] hover:bg-slate-50 dark:hover:bg-[#21262D] disabled:opacity-50 cursor-pointer"
              >
                Previous
              </button>
              <span className="text-slate-500 dark:text-[#8B949E]">
                Page {safePage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={safePage === totalPages}
                className="px-3 py-1.5 border border-gray-300 dark:border-[#30363D] rounded text-slate-700 dark:text-[#C9D1D9] hover:bg-slate-50 dark:hover:bg-[#21262D] disabled:opacity-50 cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* Enlarged Diagram Modal */}
      {enlargedDiagram && (
        <div
          className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center z-50 p-4"
          onClick={() => setEnlargedDiagram(null)}
        >
          <div
            className="bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#2E3440] rounded-xl p-4 max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-200 dark:border-[#2E3440]">
              <span className="text-xs font-mono font-bold text-slate-800 dark:text-[#F0F6FC]">
                {enlargedDiagram.title}
              </span>
              <button
                type="button"
                onClick={() => setEnlargedDiagram(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-[#F0F6FC] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto flex items-center justify-center bg-slate-50 dark:bg-[#0E1117] rounded-lg p-4">
              <img
                src={enlargedDiagram.src}
                alt={enlargedDiagram.title}
                className="max-h-[70vh] max-w-full object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}

      {/* Raw JSON Inspection Modal */}
      {selectedLogForJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-slate-900 border border-slate-700 text-slate-100 rounded-lg shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col font-mono text-xs">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-slate-200">{selectedLogForJson.title}</span>
              <button
                onClick={() => setSelectedLogForJson(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              <pre className="p-3 bg-slate-950 rounded border border-slate-800 text-[11px] text-emerald-400 overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(selectedLogForJson.json, null, 2)}
              </pre>
            </div>

            <div className="px-5 py-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedLogForJson(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200 font-semibold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Success Modal */}
      {importSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-[#161B22] rounded-lg border border-slate-200 dark:border-[#2E3440] shadow-xl max-w-md w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-[#F0F6FC]">Import Completed Successfully</h3>
              <p className="text-xs text-slate-600 dark:text-[#8B949E] mt-1">
                Successfully committed <strong>{importSuccessModal.count}</strong> verified questions with diagrams into the Question Bank repository with KaTeX mathematics and solution explanations.
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => setImportSuccessModal(null)}
                className="px-4 py-2 border border-gray-300 dark:border-[#30363D] rounded text-xs font-semibold text-slate-700 dark:text-[#C9D1D9] hover:bg-slate-50 dark:hover:bg-[#21262D] cursor-pointer"
              >
                Continue In Importer
              </button>
              <Link
                to="/admin/questions"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-[#1F6FEB] dark:hover:bg-[#388BFD] text-white rounded text-xs font-semibold shadow-xs cursor-pointer"
              >
                View Question Bank
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DevQuestionImporterPage;
