import React, { useState, useEffect, useRef } from 'react';
import api from '../../api/client';
import MathRenderer from '../../components/common/MathRenderer';
import { resolveCorrectAnswer } from '../../utils/questionImportHelpers';
import {
  Upload,
  FileJson,
  Key,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Download,
  Check,
  Sparkles,
  HelpCircle,
  FileText,
  ArrowLeft,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface QuestionItem {
  id?: string;
  text?: string;
  questionText?: string;
  latexQuestion?: string;
  question?: string;
  options?: string[];
  latexOptions?: string[];
  type?: string;
  questionType?: string;
  correctAnswer?: any;
  marks?: number;
  negativeMarks?: number;
  difficulty?: string;
  explanation?: string;
  subjectId?: string;
  chapterId?: string;
  // Verification states added during batch processing
  verificationStatus?: 'passed' | 'flagged' | 'pending';
  flagReason?: string | null;
  modelUsed?: string;
}

export const QuestionImportPage: React.FC = () => {
  // Input states
  const [rawJsonInput, setRawJsonInput] = useState<string>('');
  const [uploadedFileInfo, setUploadedFileInfo] = useState<{ name: string; size: string; count: number } | null>(null);
  const [apiKeyOverride, setApiKeyOverride] = useState<string>('');
  const [showApiKeyInfo, setShowApiKeyInfo] = useState<boolean>(false);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedChapterId, setSelectedChapterId] = useState<string>('');
  const [subjects, setSubjects] = useState<any[]>([]);

  // Processing states
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [batchSize, setBatchSize] = useState<number>(5);
  const [filterTab, setFilterTab] = useState<'ALL' | 'PASSED' | 'FLAGGED'>('ALL');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10;

  // Import / Export action states
  const [isImportingVerified, setIsImportingVerified] = useState<boolean>(false);
  const [importProgressText, setImportProgressText] = useState<string>('');
  const [importSuccessModal, setImportSuccessModal] = useState<{ count: number } | null>(null);

  // Drag and drop ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const processingRef = useRef<{ isProcessing: boolean; isPaused: boolean }>({ isProcessing: false, isPaused: false });
  const questionsRef = useRef<QuestionItem[]>([]);

  // Keep ref in sync
  useEffect(() => {
    processingRef.current = { isProcessing, isPaused };
  }, [isProcessing, isPaused]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  // Load subjects for assigning to imported questions
  useEffect(() => {
    api.get('/questions/subjects')
      .then((res) => {
        const list = res.data.subjects || [];
        setSubjects(list);
        if (list.length > 0 && !selectedSubjectId) {
          setSelectedSubjectId(list[0].id);
          if (list[0].chapters && list[0].chapters.length > 0) {
            setSelectedChapterId(list[0].chapters[0].id);
          }
        }
      })
      .catch((err) => console.error('Failed to load subjects:', err));
  }, []);

  // Update chapter dropdown when subject changes
  const handleSubjectChange = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    const sub = subjects.find(s => s.id === subjectId);
    if (sub && sub.chapters && sub.chapters.length > 0) {
      setSelectedChapterId(sub.chapters[0].id);
    } else {
      setSelectedChapterId('');
    }
  };

  // Handle File Upload (.json)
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
          processingRef.current = { isProcessing: false, isPaused: false };
          setIsProcessing(false);
          setIsPaused(false);
          setRawJsonInput('');
          setUploadedFileInfo({
            name: file.name,
            size: (file.size / 1024).toFixed(1) + ' KB',
            count: formatted.length,
          });
        }
      } catch (err: any) {
        alert('Invalid JSON file format: ' + err.message);
      }
    };
    reader.onerror = () => {
      alert('Failed to read the selected file.');
    };
    reader.readAsText(file);
  };

  const normalizeOptionText = (opt: any): string => {
    if (typeof opt === 'string') return opt;
    if (opt && typeof opt === 'object') {
      const candidate = opt.latex ?? opt.text ?? opt.value;
      return candidate !== undefined && candidate !== null ? String(candidate) : '';
    }
    return opt != null ? String(opt) : '';
  };

  const parseJsonToList = (jsonStr: string): any[] => {
    const parsed = JSON.parse(jsonStr);
    let rawList: any[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && Array.isArray(parsed.questions)) {
      rawList = parsed.questions;
    } else if (parsed && typeof parsed === 'object') {
      rawList = [parsed];
    }

    return rawList.map((q) => {
      // Prioritize latexOptions if available, falling back to options
      const rawOpts = q.latexOptions && q.latexOptions.length > 0 ? q.latexOptions : q.options || [];
      const rawOptsArray = Array.isArray(rawOpts)
        ? rawOpts
        : typeof rawOpts === 'object' && rawOpts !== null
        ? Object.values(rawOpts)
        : [];
      const normalizedOptions: string[] = rawOptsArray.map(normalizeOptionText);
      const resolvedAnswer = resolveCorrectAnswer(
        q,
        rawOptsArray,
        q.type || q.questionType || 'SINGLE_CHOICE'
      );

      return {
        ...q,
        options: normalizedOptions,
        latexOptions: normalizedOptions,
        correctAnswer: resolvedAnswer !== undefined ? resolvedAnswer : q.correctAnswer,
      };
    });
  };

  // Parse JSON and initialize questions from manual textarea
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
      processingRef.current = { isProcessing: false, isPaused: false };
      setIsProcessing(false);
      setIsPaused(false);
      setUploadedFileInfo(null);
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

  // Start or Resume AI Verification Micro-batch Loop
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

    // Set processing ref synchronously before loop checks
    processingRef.current = { isProcessing: true, isPaused: false };
    setIsProcessing(true);
    setIsPaused(false);

    const questionsSnapshot = questionsRef.current.length > 0 ? questionsRef.current : questions;

    while (idx < questionsSnapshot.length) {
      // Check current ref state for pause or cancellation
      if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
        break;
      }

      const batch = questionsSnapshot.slice(idx, idx + batchSize);
      const payloadQuestions = batch.map((q) => ({
        text: q.text || q.questionText || q.latexQuestion || q.question || '',
        options: q.options || q.latexOptions || [],
        type: q.type || q.questionType || 'SINGLE_CHOICE',
        correctAnswer: q.correctAnswer,
      }));

      try {
        const res = await api.post('/questions/ai-verify-batch', {
          questions: payloadQuestions,
          apiKey: apiKeyOverride.trim() || undefined,
          apiKeyOverride: apiKeyOverride.trim() || undefined,
        });

        // If stopped/reset while request was in-flight, exit cleanly
        if (!processingRef.current.isProcessing && !processingRef.current.isPaused) {
          break;
        }

        const results = res.data.results || [];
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
      } catch (err: any) {
        if (!processingRef.current.isProcessing && !processingRef.current.isPaused) {
          break;
        }
        console.error('Batch verification error:', err);
        // Mark current batch as flagged with error
        setQuestions((prev) => {
          const updated = [...prev];
          for (let i = idx; i < Math.min(idx + batchSize, updated.length); i++) {
            if (updated[i].verificationStatus === 'pending') {
              updated[i] = {
                ...updated[i],
                verificationStatus: 'flagged',
                flagReason: err.response?.data?.error || err.message || 'AI Verification request failed',
              };
            }
          }
          return updated;
        });
      }

      idx += batchSize;
      setCurrentIndex(idx);

      if (!processingRef.current.isProcessing || processingRef.current.isPaused) {
        break;
      }

      // Brief yield to keep UI responsive
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    if (idx >= questionsSnapshot.length) {
      processingRef.current = { isProcessing: false, isPaused: false };
      setIsProcessing(false);
      setIsPaused(false);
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
  };

  const handleReset = () => {
    processingRef.current = { isProcessing: false, isPaused: false };
    setIsProcessing(false);
    setIsPaused(false);
    setCurrentIndex(0);
    setQuestions((prev) =>
      prev.map((q) => ({ ...q, verificationStatus: 'pending', flagReason: null, modelUsed: undefined }))
    );
  };

  // Import All Passed Questions in safe chunks
  const handleImportVerified = async () => {
    const passedQuestions = questions.filter((q) => q.verificationStatus === 'passed');
    if (passedQuestions.length === 0) {
      alert('No passed questions available to import.');
      return;
    }

    if (!selectedSubjectId) {
      alert('Please select a target subject for imported questions.');
      return;
    }

    setIsImportingVerified(true);
    setImportProgressText(`Importing 0 of ${passedQuestions.length}...`);
    try {
      const payloadList = passedQuestions.map((q) => ({
        subjectId: selectedSubjectId,
        chapterId: selectedChapterId || undefined,
        subject: (q as any).subject || (q as any).subjectName,
        chapter: (q as any).chapter || (q as any).topic || (q as any).chapterName,
        type: q.type || q.questionType || 'SINGLE_CHOICE',
        text: q.text || q.questionText || q.latexQuestion || q.question || '',
        options: q.options || q.latexOptions || ['Option A', 'Option B', 'Option C', 'Option D'],
        correctAnswer: q.correctAnswer !== undefined ? q.correctAnswer : 0,
        correctOptions: (q as any).correctOptions,
        marks: q.marks || 4,
        negativeMarks: q.negativeMarks || 1,
        difficulty: q.difficulty || 'MEDIUM',
        explanation: q.explanation || (q as any).solution || (q as any).detailedSolution || undefined,
        diagramPath: (q as any).diagramPath || (q as any).localImagePath || undefined,
        hasDiagram: Boolean((q as any).hasDiagram || (q as any).diagramPath || (q as any).localImagePath),
      }));

      const IMPORT_CHUNK_SIZE = 50;
      let totalImported = 0;

      for (let i = 0; i < payloadList.length; i += IMPORT_CHUNK_SIZE) {
        const chunk = payloadList.slice(i, i + IMPORT_CHUNK_SIZE);
        setImportProgressText(`Importing ${Math.min(i + chunk.length, payloadList.length)} of ${payloadList.length}...`);
        const res = await api.post('/questions/import-verified', {
          questions: chunk,
        });
        totalImported += (res.data.imported ?? res.data.count ?? 0);
      }

      setImportSuccessModal({ count: totalImported });
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to import verified questions');
    } finally {
      setIsImportingVerified(false);
      setImportProgressText('');
    }
  };

  // Export Flagged Questions
  const handleExportFlagged = () => {
    const flaggedQuestions = questions.filter((q) => q.verificationStatus === 'flagged');
    if (flaggedQuestions.length === 0) {
      alert('No flagged questions to export.');
      return;
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(flaggedQuestions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `flagged_questions_${timestamp}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Computed statistics
  const totalCount = questions.length;
  const processedCount = questions.filter((q) => q.verificationStatus === 'passed' || q.verificationStatus === 'flagged').length;
  const passedCount = questions.filter((q) => q.verificationStatus === 'passed').length;
  const flaggedCount = questions.filter((q) => q.verificationStatus === 'flagged').length;
  const pendingCount = questions.filter((q) => q.verificationStatus === 'pending').length;
  const progressPercent = totalCount > 0 ? Math.round((processedCount / totalCount) * 100) : 0;

  // Filtered list for review
  const displayedQuestions = questions.filter((q) => {
    if (filterTab === 'PASSED') return q.verificationStatus === 'passed';
    if (filterTab === 'FLAGGED') return q.verificationStatus === 'flagged';
    return true; // ALL
  });

  const totalPages = Math.max(1, Math.ceil(displayedQuestions.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQuestions = displayedQuestions.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-gray-200 gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Link
              to="/admin/questions"
              className="inline-flex items-center text-xs font-mono text-slate-500 hover:text-slate-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Question Bank
            </Link>
          </div>
          <h1 className="text-xl font-bold text-slate-900 mt-1 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-500" />
            <span>AI Question Importer & Verifier</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Bulk audit extracted question banks with Google Gemini models, KaTeX validation, and micro-batch runner.
          </p>
        </div>

        {questions.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportFlagged}
              disabled={flaggedCount === 0}
              className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-2 rounded border border-amber-300 transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Flagged ({flaggedCount})</span>
            </button>
            <button
              onClick={handleImportVerified}
              disabled={passedCount === 0 || isImportingVerified}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded transition shadow-xs disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isImportingVerified ? (importProgressText || 'Importing...') : `Import All Passed (${passedCount})`}</span>
            </button>
          </div>
        )}
      </div>

      {/* Setup & Configuration Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Step 1: Input JSON */}
        <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileJson className="w-4 h-4 text-blue-600" />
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
                className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-2.5 py-1.5 rounded border border-slate-300 transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .json</span>
              </button>
            </div>
          </div>

          {uploadedFileInfo ? (
            <div className="flex items-center justify-between p-4 bg-blue-50/70 border border-blue-200 rounded text-xs text-blue-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-blue-100 text-blue-700 rounded-lg flex items-center justify-center shrink-0">
                  <FileJson className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">{uploadedFileInfo.name}</div>
                  <div className="text-[11px] text-blue-700 font-mono mt-0.5">
                    {uploadedFileInfo.size} • {uploadedFileInfo.count} questions loaded and ready for audit
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setUploadedFileInfo(null);
                  setQuestions([]);
                  setCurrentIndex(0);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="text-slate-400 hover:text-rose-600 p-1.5 transition"
                title="Remove file and clear"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <div>
              <textarea
                rows={5}
                value={rawJsonInput}
                onChange={(e) => setRawJsonInput(e.target.value)}
                placeholder="Paste JSON array with questions here, or click 'Upload .json' above..."
                className="w-full font-mono text-xs p-3 bg-slate-50 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 font-mono">
              {questions.length > 0 ? `${questions.length} questions loaded` : 'No questions loaded'}
            </span>
            {!uploadedFileInfo && (
              <button
                onClick={handleLoadFromText}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs cursor-pointer"
              >
                Load Questions
              </button>
            )}
          </div>
        </div>

        {/* Step 2: Config & AI Override */}
        <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Key className="w-4 h-4 text-amber-600" />
            <span>Step 2: Gemini API & Target Settings</span>
          </h2>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700 flex items-center gap-1">
                  <span>Gemini API Key Override</span>
                  <button
                    onClick={() => setShowApiKeyInfo(!showApiKeyInfo)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">Optional</span>
              </div>
              <input
                type="password"
                value={apiKeyOverride}
                onChange={(e) => setApiKeyOverride(e.target.value)}
                placeholder="Defaults to server env"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              />
              {showApiKeyInfo && (
                <p className="text-[11px] text-slate-500 mt-1 bg-amber-50 p-2 rounded border border-amber-200">
                  If left blank, the server uses its configured environment Gemini API key with the multi-model fallback waterfall (`gemini-3.8-flash`, etc.).
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Subject</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Chapter</label>
              <select
                value={selectedChapterId}
                onChange={(e) => setSelectedChapterId(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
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

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Micro-batch Size (5-10)</label>
              <select
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              >
                <option value={5}>5 questions / batch</option>
                <option value={8}>8 questions / batch</option>
                <option value={10}>10 questions / batch</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Step 3: Micro-Batch Runner & Progress */}
      {questions.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Step 3: Micro-Batch Verification Runner</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Iteratively audits question structure, KaTeX syntax balances, and options via Gemini API.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {!isProcessing && !isPaused && (
                <button
                  onClick={startVerification}
                  className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Verification</span>
                </button>
              )}

              {isProcessing && (
                <button
                  onClick={handlePause}
                  className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
              )}

              {isPaused && (
                <button
                  onClick={startVerification}
                  className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-4 py-2 rounded transition shadow-xs"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
              )}

              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded border border-slate-300 transition"
                title="Reset Verification"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Progress Bar & Counters */}
          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-700 font-semibold">
                Progress: {processedCount} / {totalCount} ({progressPercent}%)
              </span>
              <div className="flex items-center space-x-3">
                <span className="text-emerald-600 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Passed: {passedCount}
                </span>
                <span className="text-amber-600 font-semibold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Flagged: {flaggedCount}
                </span>
                <span className="text-slate-400 font-semibold">
                  Pending: {pendingCount}
                </span>
              </div>
            </div>

            <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden border border-slate-200">
              <div
                className="bg-purple-600 h-2.5 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Review & KaTeX Preview */}
      {questions.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <span>Step 4: Audit Review & KaTeX Preview</span>
            </h2>

            {/* Filter Tabs */}
            <div className="flex items-center bg-slate-100 p-1 rounded border border-slate-200">
              <button
                onClick={() => {
                  setFilterTab('ALL');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded transition ${
                  filterTab === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({totalCount})
              </button>
              <button
                onClick={() => {
                  setFilterTab('PASSED');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded transition ${
                  filterTab === 'PASSED' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Passed ({passedCount})
              </button>
              <button
                onClick={() => {
                  setFilterTab('FLAGGED');
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-xs font-medium rounded transition ${
                  filterTab === 'FLAGGED' ? 'bg-white text-amber-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Flagged ({flaggedCount})
              </button>
            </div>
          </div>

          {/* Question Cards List */}
          <div className="divide-y divide-gray-200 max-h-[800px] overflow-y-auto">
            {displayedQuestions.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                No questions match the current filter.
              </div>
            ) : (
              paginatedQuestions.map((q, idx) => {
                const globalIdx = (safePage - 1) * pageSize + idx;
                const qText = q.text || q.questionText || q.latexQuestion || q.question || 'Untitled Question';
                const opts = q.options || q.latexOptions || [];
                const qType = q.type || q.questionType || 'SINGLE_CHOICE';

                return (
                  <div key={globalIdx} className="p-5 hover:bg-slate-50/50 transition space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                          #{globalIdx + 1}
                        </span>
                        <span className="font-mono text-[10px] uppercase bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                          {qType}
                        </span>
                        {q.difficulty && (
                          <span className="font-mono text-[10px] uppercase bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                            {q.difficulty}
                          </span>
                        )}
                      </div>

                      {/* Status Badge */}
                      <div>
                        {q.verificationStatus === 'passed' && (
                          <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Passed {q.modelUsed ? `(${q.modelUsed})` : ''}
                          </span>
                        )}
                        {q.verificationStatus === 'flagged' && (
                          <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-300 text-xs font-semibold px-2.5 py-0.5 rounded-full" title={q.flagReason || undefined}>
                            <AlertTriangle className="w-3 h-3" /> Flagged
                          </span>
                        )}
                        {q.verificationStatus === 'pending' && (
                          <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 border border-slate-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                            Pending Audit
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Flag Reason Banner if Flagged */}
                    {q.verificationStatus === 'flagged' && q.flagReason && (
                      <div className="bg-amber-50 border border-amber-200 rounded p-2.5 text-xs text-amber-900 flex items-start gap-2">
                        <XCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">Audit Flag Reason: </span>
                          <span>{q.flagReason}</span>
                        </div>
                      </div>
                    )}

                    {/* Question Text with MathRenderer */}
                    <div className="text-sm font-medium text-slate-900">
                      <MathRenderer content={qText} />
                    </div>

                    {/* Options Preview */}
                    {opts.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {opts.map((opt, oIdx) => {
                          const isCorrect = Array.isArray(q.correctAnswer)
                            ? q.correctAnswer.includes(oIdx)
                            : q.correctAnswer === oIdx;

                          return (
                            <div
                              key={oIdx}
                              className={`p-2 rounded border text-xs flex items-start gap-2 ${
                                isCorrect
                                  ? 'bg-emerald-50/60 border-emerald-300 text-emerald-900'
                                  : 'bg-white border-slate-200 text-slate-700'
                              }`}
                            >
                              <span className={`font-mono font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {String.fromCharCode(65 + oIdx)}
                              </span>
                              <div className="flex-1 mt-0.5">
                                <MathRenderer content={opt} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Navigation Footer */}
          {displayedQuestions.length > pageSize && (
            <div className="px-5 py-3 bg-slate-50 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs font-mono">
              <span className="text-slate-600">
                Showing <span className="font-semibold text-slate-900">{(safePage - 1) * pageSize + 1}</span> to{' '}
                <span className="font-semibold text-slate-900">{Math.min(safePage * pageSize, displayedQuestions.length)}</span> of{' '}
                <span className="font-semibold text-slate-900">{displayedQuestions.length}</span> questions
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="px-3 py-1.5 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-medium transition cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-3 py-1.5 text-slate-700 bg-slate-100 rounded border border-slate-200">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="px-3 py-1.5 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 font-medium transition cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Success Modal */}
      {importSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg border border-gray-200 p-6 max-w-md w-full shadow-xl space-y-4 text-center">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Questions Imported Successfully!</h3>
            <p className="text-xs text-slate-600">
              Successfully imported <span className="font-bold text-emerald-700">{importSuccessModal.count}</span> verified questions into the question repository.
            </p>
            <div className="pt-2">
              <button
                onClick={() => {
                  setImportSuccessModal(null);
                  window.location.href = '/admin/questions';
                }}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2.5 rounded transition"
              >
                Return to Question Bank
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuestionImportPage;
