import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import type { Subject, Question, ExamEnvironment } from '../../types';
import MathRenderer from '../../components/common/MathRenderer';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Search,
  Check,
  Sparkles,
  Sliders,
  Layers,
  Clock,
  Calendar,
  Shuffle,
  Save,
  Send,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  X,
} from 'lucide-react';

interface BuilderSection {
  subjectId: string;
  name: string;
  marksPerQuestion: number;
  negativeMarksPerQuestion: number;
  allowSectionJump: boolean;
  selectedQuestions: Question[];
}

type ResultReleaseMode = 'IMMEDIATE' | 'DELAY' | 'SCHEDULED';
type BuilderTab = 'CURATOR' | 'SETTINGS';

function toLocalDateTimeInput(isoString?: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatOptionLabel(opt: any): string {
  if (typeof opt === 'string') return opt;
  if (opt && typeof opt === 'object') return opt.text || opt.latex || opt.value || '';
  return String(opt ?? '');
}

function getOptionImageUrl(opt: any): string | null {
  if (opt && typeof opt === 'object') {
    return opt.imageUrl || opt.diagramUrl || null;
  }
  return null;
}

function isOptionCorrect(q: Question, idx: number): boolean {
  if (q.type === 'SINGLE_CHOICE') return Number(q.correctAnswer) === idx;
  if (q.type === 'MULTIPLE_CHOICE' && Array.isArray(q.correctAnswer)) {
    return q.correctAnswer.map(Number).includes(idx);
  }
  return false;
}

export const ExamBuilderPage: React.FC = () => {
  const { id: examId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(examId);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<BuilderTab>('CURATOR');
  const [mobileCuratorPane, setMobileCuratorPane] = useState<'SECTIONS' | 'QUESTIONS' | 'QUEUE'>('QUESTIONS');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Auxiliary data
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Exam Core Metadata
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState(180);
  const [examEnv, setExamEnv] = useState<ExamEnvironment>('FULLSCREEN_BROWSER');
  const [allowReview, setAllowReview] = useState(true);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [isPublished, setIsPublished] = useState(false);

  // Result Release Policy
  const [resultMode, setResultMode] = useState<ResultReleaseMode>('IMMEDIATE');
  const [resultDelayMinutes, setResultDelayMinutes] = useState<number>(30);
  const [resultReleaseAt, setResultReleaseAt] = useState<string>('');

  // Exam Availability Window
  const [scheduledStart, setScheduledStart] = useState<string>('');
  const [scheduledEnd, setScheduledEnd] = useState<string>('');

  // Sections
  const [sections, setSections] = useState<BuilderSection[]>([]);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);

  // Question Browser Filters & Pagination
  const [browserQuestions, setBrowserQuestions] = useState<Question[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [chapterFilter, setChapterFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [autoPickCount, setAutoPickCount] = useState(10);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Load subjects and existing exam (if editing)
  useEffect(() => {
    const init = async () => {
      setIsInitialLoading(true);
      try {
        const subjRes = await api.get('/questions/subjects');
        const loadedSubjects: Subject[] = subjRes.data.subjects || [];
        setSubjects(loadedSubjects);

        if (examId) {
          const examRes = await api.get(`/exams/${examId}`);
          const exam = examRes.data.exam;
          setTitle(exam.title || '');
          setDescription(exam.description || '');
          setDuration(exam.duration || 180);
          setExamEnv(exam.examEnvironment || 'FULLSCREEN_BROWSER');
          setAllowReview(exam.allowReview ?? true);
          setShuffleQuestions(exam.shuffleQuestions ?? false);
          setShuffleOptions(exam.shuffleOptions ?? false);
          setIsPublished(exam.isPublished ?? false);
          setScheduledStart(toLocalDateTimeInput(exam.scheduledStart));
          setScheduledEnd(toLocalDateTimeInput(exam.scheduledEnd));

          if (exam.showResultImmediately) {
            setResultMode('IMMEDIATE');
          } else if (exam.resultReleaseAt) {
            setResultMode('SCHEDULED');
            setResultReleaseAt(toLocalDateTimeInput(exam.resultReleaseAt));
          } else {
            setResultMode('DELAY');
            setResultDelayMinutes(exam.resultDelayMinutes || 30);
          }

          if (exam.sections && exam.sections.length > 0) {
            setSections(
              exam.sections.map((sec: any) => ({
                subjectId: sec.subjectId,
                name: sec.name,
                marksPerQuestion: sec.marksPerQuestion ?? 4,
                negativeMarksPerQuestion: sec.negativeMarksPerQuestion ?? 1,
                allowSectionJump: sec.allowSectionJump ?? true,
                selectedQuestions: (sec.questions || [])
                  .sort((a: any, b: any) => a.order - b.order)
                  .map((eq: any) => eq.question)
                  .filter(Boolean),
              }))
            );
          } else if (loadedSubjects.length > 0) {
            setSections([
              {
                subjectId: loadedSubjects[0].id,
                name: `${loadedSubjects[0].name} Section`,
                marksPerQuestion: 4,
                negativeMarksPerQuestion: 1,
                allowSectionJump: true,
                selectedQuestions: [],
              },
            ]);
          }
        } else if (loadedSubjects.length > 0) {
          setSections([
            {
              subjectId: loadedSubjects[0].id,
              name: `${loadedSubjects[0].name} Section`,
              marksPerQuestion: 4,
              negativeMarksPerQuestion: 1,
              allowSectionJump: true,
              selectedQuestions: [],
            },
          ]);
        }
      } catch (err: any) {
        setErrorBanner(err.response?.data?.error || 'Failed to initialize Exam Builder.');
      } finally {
        setIsInitialLoading(false);
      }
    };
    init();
  }, [examId]);

  const activeSection = sections[activeSectionIdx] || null;
  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === activeSection?.subjectId) || null,
    [subjects, activeSection?.subjectId]
  );

  // Fetch filtered questions for the active section's subject
  const fetchBrowserQuestions = useCallback(async () => {
    if (!activeSection?.subjectId) return;
    setIsLoadingQuestions(true);
    try {
      const params: Record<string, any> = {
        subjectId: activeSection.subjectId,
        page,
        limit: 25,
      };
      if (chapterFilter) params.chapterId = chapterFilter;
      if (typeFilter) params.type = typeFilter;
      if (difficultyFilter) params.difficulty = difficultyFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

      const res = await api.get('/questions', { params });
      setBrowserQuestions(res.data.questions || []);
      if (res.data.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error('Failed to fetch questions:', err);
    } finally {
      setIsLoadingQuestions(false);
    }
  }, [activeSection?.subjectId, page, chapterFilter, typeFilter, difficultyFilter, debouncedSearch]);

  useEffect(() => {
    fetchBrowserQuestions();
  }, [fetchBrowserQuestions]);

  // Reset chapter filter when switching sections/subjects
  useEffect(() => {
    setChapterFilter('');
    setPage(1);
  }, [activeSectionIdx, activeSection?.subjectId]);

  // Computed Blueprint Metrics
  const totalQuestionsCount = useMemo(
    () => sections.reduce((sum, s) => sum + s.selectedQuestions.length, 0),
    [sections]
  );

  const totalMarks = useMemo(
    () => sections.reduce((sum, s) => sum + s.selectedQuestions.length * s.marksPerQuestion, 0),
    [sections]
  );

  // Section Management Handlers
  const handleAddSection = () => {
    if (subjects.length === 0) return;
    const usedIds = new Set(sections.map((s) => s.subjectId));
    const nextSubj = subjects.find((s) => !usedIds.has(s.id)) || subjects[0];
    const nextSections = [
      ...sections,
      {
        subjectId: nextSubj.id,
        name: `${nextSubj.name} Section`,
        marksPerQuestion: 4,
        negativeMarksPerQuestion: 1,
        allowSectionJump: true,
        selectedQuestions: [],
      },
    ];
    setSections(nextSections);
    setActiveSectionIdx(nextSections.length - 1);
  };

  const handleRemoveSection = (idx: number) => {
    if (sections.length <= 1) {
      setErrorBanner('An exam must have at least one section.');
      return;
    }
    const copy = sections.filter((_, i) => i !== idx);
    setSections(copy);
    if (activeSectionIdx >= copy.length) {
      setActiveSectionIdx(Math.max(0, copy.length - 1));
    }
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSections(copy);
    setActiveSectionIdx(target);
  };

  const updateActiveSection = (patch: Partial<BuilderSection>) => {
    setSections((prev) =>
      prev.map((sec, i) => (i === activeSectionIdx ? { ...sec, ...patch } : sec))
    );
  };

  // Question Selection Handlers
  const selectedIdsSet = useMemo(
    () => new Set((activeSection?.selectedQuestions || []).map((q) => q.id)),
    [activeSection?.selectedQuestions]
  );

  const toggleQuestion = (q: Question) => {
    if (!activeSection) return;
    if (selectedIdsSet.has(q.id)) {
      updateActiveSection({
        selectedQuestions: activeSection.selectedQuestions.filter((item) => item.id !== q.id),
      });
    } else {
      updateActiveSection({
        selectedQuestions: [...activeSection.selectedQuestions, q],
      });
    }
  };

  const moveSelectedQuestion = (qIdx: number, dir: -1 | 1) => {
    if (!activeSection) return;
    const target = qIdx + dir;
    if (target < 0 || target >= activeSection.selectedQuestions.length) return;
    const copy = [...activeSection.selectedQuestions];
    [copy[qIdx], copy[target]] = [copy[target], copy[qIdx]];
    updateActiveSection({ selectedQuestions: copy });
  };

  const handleAutoPick = async () => {
    if (!activeSection) return;
    const count = Math.max(1, Math.min(100, Number(autoPickCount) || 10));
    try {
      const params: Record<string, any> = {
        subjectId: activeSection.subjectId,
        page: 1,
        limit: 100,
      };
      if (chapterFilter) params.chapterId = chapterFilter;
      if (typeFilter) params.type = typeFilter;
      if (difficultyFilter) params.difficulty = difficultyFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

      const res = await api.get('/questions', { params });
      const pool: Question[] = (res.data.questions || []).filter(
        (q: Question) => !selectedIdsSet.has(q.id)
      );
      if (pool.length === 0) {
        setErrorBanner('No additional unselected questions match the current filters.');
        return;
      }
      // Shuffle pool client-side for random pick
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, count);
      updateActiveSection({
        selectedQuestions: [...activeSection.selectedQuestions, ...shuffled],
      });
      setErrorBanner(null);
    } catch {
      setErrorBanner('Failed to auto-pick questions.');
    }
  };

  const applyPreset = (preset: 'MHT_CET' | 'JEE_MAIN' | 'QUICK_30') => {
    if (preset === 'MHT_CET') {
      setDuration(180);
      setExamEnv('FULLSCREEN_BROWSER');
      setShuffleQuestions(true);
      setShuffleOptions(true);
      if (!title.trim()) setTitle('MHT-CET Full Length Mock Test');
    } else if (preset === 'JEE_MAIN') {
      setDuration(180);
      setExamEnv('FULLSCREEN_BROWSER');
      setShuffleQuestions(true);
      setShuffleOptions(true);
      if (!title.trim()) setTitle('JEE Main Pattern Mock Examination');
    } else {
      setDuration(30);
      setExamEnv('STANDARD_BROWSER');
      if (!title.trim()) setTitle('Topic Practice Assessment');
    }
  };

  // Save Handler
  const handleSave = async (publishNow?: boolean) => {
    setErrorBanner(null);

    if (!title.trim()) {
      setErrorBanner('Exam Title is required.');
      setActiveTab('SETTINGS');
      return;
    }

    if (sections.length === 0) {
      setErrorBanner('Add at least one subject section.');
      return;
    }

    const emptySection = sections.find((s) => s.selectedQuestions.length === 0);
    if (emptySection) {
      setErrorBanner(`Section "${emptySection.name}" has no questions selected.`);
      setActiveTab('CURATOR');
      return;
    }

    if (resultMode === 'SCHEDULED' && !resultReleaseAt) {
      setErrorBanner('Please select a Release Date & Time for scheduled results.');
      setActiveTab('SETTINGS');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      duration: Math.max(1, Number(duration) || 60),
      totalMarks,
      isPublished: publishNow !== undefined ? publishNow : isPublished,
      examEnvironment: examEnv,
      allowReview,
      shuffleQuestions,
      shuffleOptions,
      showResultImmediately: resultMode === 'IMMEDIATE',
      resultDelayMinutes: resultMode === 'DELAY' ? Math.max(1, Number(resultDelayMinutes) || 30) : null,
      resultReleaseAt:
        resultMode === 'SCHEDULED' && resultReleaseAt
          ? new Date(resultReleaseAt).toISOString()
          : null,
      scheduledStart: scheduledStart ? new Date(scheduledStart).toISOString() : null,
      scheduledEnd: scheduledEnd ? new Date(scheduledEnd).toISOString() : null,
      sections: sections.map((sec, idx) => ({
        subjectId: sec.subjectId,
        name: sec.name.trim() || 'Untitled Section',
        order: idx,
        questionCount: sec.selectedQuestions.length,
        marksPerQuestion: Number(sec.marksPerQuestion) || 0,
        negativeMarksPerQuestion: Number(sec.negativeMarksPerQuestion) || 0,
        allowSectionJump: sec.allowSectionJump,
        questionIds: sec.selectedQuestions.map((q) => q.id),
      })),
    };

    setIsSaving(true);
    try {
      if (isEditing && examId) {
        await api.put(`/exams/${examId}`, payload);
      } else {
        await api.post('/exams', payload);
      }
      navigate('/admin/exams');
    } catch (err: any) {
      setErrorBanner(err.response?.data?.error || 'Failed to save examination.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isInitialLoading) {
    return (
      <div className="h-dvh flex items-center justify-center bg-[#FBF9F5] dark:bg-[#0E1117] text-[#1C1D21] dark:text-[#E6E8EC]">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#1A2B4C] dark:border-[#C88A2D] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="font-mono text-xs uppercase tracking-wider text-[#575A65] dark:text-[#8E929E]">
            Initializing Exam Builder...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh flex flex-col overflow-hidden bg-[#FBF9F5] dark:bg-[#0E1117] text-[#1C1D21] dark:text-[#E6E8EC] font-sans">
      {/* Top Instrument Header */}
      <header className="bg-[#1A2B4C] text-[#FBF9F5] border-b border-[#1C1D21] px-3 sm:px-4 lg:px-6 py-2 sm:py-0 min-h-16 shrink-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4 shadow-tactile z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/admin/exams')}
            aria-label="Back to Exams"
            className="inline-flex items-center justify-center gap-1.5 min-h-10 min-w-10 sm:min-h-0 sm:min-w-0 bg-[#121F38] hover:bg-[#1E2E4A] text-[#C88A2D] hover:text-white text-xs font-mono px-2.5 sm:px-3 py-1.5 border border-[#2E323B] btn-tactile shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">EXAMS</span>
          </button>

          <div className="hidden sm:block min-w-0 flex-1 max-w-md">
            <label htmlFor="header-exam-title" className="sr-only">
              Exam Title
            </label>
            <input
              id="header-exam-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter Examination Title..."
              className="w-full bg-[#121F38] border border-[#2E323B] focus:border-[#C88A2D] focus:outline-none px-3 py-1.5 text-sm font-serif font-bold text-white placeholder-[#8E929E]"
            />
          </div>

          {/* Mobile compact blueprint readout */}
          <div className="flex sm:hidden items-center gap-2 font-mono text-[11px] bg-[#121F38] border border-[#2E323B] px-2.5 py-1.5 truncate">
            <span className="text-[#C88A2D] font-bold">{totalQuestionsCount} Qs</span>
            <span className="text-[#8E929E]">·</span>
            <span className="text-white font-bold">{totalMarks}m</span>
          </div>

          {!isEditing && (
            <div className="hidden xl:flex items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase text-[#8E929E] mr-1">Presets:</span>
              <button
                type="button"
                onClick={() => applyPreset('MHT_CET')}
                className="font-mono text-[10px] px-2 py-1 bg-[#121F38] hover:bg-[#1E2E4A] border border-[#2E323B] text-[#C88A2D] cursor-pointer"
              >
                MHT-CET
              </button>
              <button
                type="button"
                onClick={() => applyPreset('JEE_MAIN')}
                className="font-mono text-[10px] px-2 py-1 bg-[#121F38] hover:bg-[#1E2E4A] border border-[#2E323B] text-[#C88A2D] cursor-pointer"
              >
                JEE MAIN
              </button>
              <button
                type="button"
                onClick={() => applyPreset('QUICK_30')}
                className="font-mono text-[10px] px-2 py-1 bg-[#121F38] hover:bg-[#1E2E4A] border border-[#2E323B] text-[#C88A2D] cursor-pointer"
              >
                30M QUIZ
              </button>
            </div>
          )}
        </div>

        {/* Live Blueprint Readout */}
        <div className="hidden lg:flex items-center gap-4 font-mono text-xs bg-[#121F38] border border-[#2E323B] px-3.5 py-1.5">
          <div>
            <span className="text-[#8E929E] text-[10px] uppercase mr-1.5">Sec</span>
            <span className="font-bold text-white">{sections.length}</span>
          </div>
          <div className="w-px h-3.5 bg-[#2E323B]" />
          <div>
            <span className="text-[#8E929E] text-[10px] uppercase mr-1.5">Qs</span>
            <span className="font-bold text-[#C88A2D]">{totalQuestionsCount}</span>
          </div>
          <div className="w-px h-3.5 bg-[#2E323B]" />
          <div>
            <span className="text-[#8E929E] text-[10px] uppercase mr-1.5">Marks</span>
            <span className="font-bold text-white">{totalMarks}</span>
          </div>
          <div className="w-px h-3.5 bg-[#2E323B]" />
          <div>
            <span className="text-[#8E929E] text-[10px] uppercase mr-1.5">Dur</span>
            <span className="font-bold text-white">{duration}m</span>
          </div>
        </div>

        {/* Save Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 min-h-10 sm:min-h-0 bg-[#121F38] hover:bg-[#1E2E4A] text-white text-xs font-mono px-2.5 sm:px-3 py-1.5 border border-[#2E323B] btn-tactile"
          >
            <Save className="w-3.5 h-3.5 text-[#C88A2D]" aria-hidden="true" />
            <span className="sm:hidden">SAVE</span>
            <span className="hidden sm:inline">{isEditing ? 'SAVE' : 'SAVE DRAFT'}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 min-h-10 sm:min-h-0 bg-[#C88A2D] hover:bg-[#B87D24] text-[#1C1D21] text-xs font-mono font-bold px-3 sm:px-3.5 py-1.5 border border-[#1C1D21] btn-tactile"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sm:hidden">{isEditing && isPublished ? 'UPDATE' : 'PUBLISH'}</span>
            <span className="hidden sm:inline">{isEditing && isPublished ? 'UPDATE LIVE' : 'SAVE & PUBLISH'}</span>
          </button>
        </div>

        {/* Mobile Title Input Row */}
        <div className="w-full sm:hidden">
          <label htmlFor="mobile-header-exam-title" className="sr-only">
            Exam Title
          </label>
          <input
            id="mobile-header-exam-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter Examination Title..."
            className="w-full bg-[#121F38] border border-[#2E323B] focus:border-[#C88A2D] focus:outline-none px-3 py-2 text-sm font-serif font-bold text-white placeholder-[#8E929E]"
          />
        </div>
      </header>

      {/* Secondary Mode Switcher + Error Banner */}
      <div className="bg-white dark:bg-[#161B22] border-b border-[#DCD6CD] dark:border-[#2E323B] px-3 sm:px-4 lg:px-6 py-2 shrink-0 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto" role="tablist" aria-label="Exam Builder Views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'CURATOR'}
            onClick={() => setActiveTab('CURATOR')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider border transition cursor-pointer shrink-0 ${
              activeTab === 'CURATOR'
                ? 'bg-[#1A2B4C] text-white border-[#1C1D21] font-bold'
                : 'bg-[#F4EFEA] dark:bg-[#21262D] text-[#575A65] dark:text-[#8E929E] border-[#DCD6CD] dark:border-[#2E323B] hover:text-[#1C1D21] dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[#C88A2D]" aria-hidden="true" />
            <span className="sm:hidden">1. Curator</span>
            <span className="hidden sm:inline">1. Sections & Question Curator</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'SETTINGS'}
            onClick={() => setActiveTab('SETTINGS')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider border transition cursor-pointer shrink-0 ${
              activeTab === 'SETTINGS'
                ? 'bg-[#1A2B4C] text-white border-[#1C1D21] font-bold'
                : 'bg-[#F4EFEA] dark:bg-[#21262D] text-[#575A65] dark:text-[#8E929E] border-[#DCD6CD] dark:border-[#2E323B] hover:text-[#1C1D21] dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-[#C88A2D]" aria-hidden="true" />
            <span className="sm:hidden">2. Settings & Policy</span>
            <span className="hidden sm:inline">2. Settings, Shuffling & Result Policy</span>
          </button>
        </div>

        {/* Quick Status Pills */}
        <div className="hidden md:flex items-center gap-2 font-mono text-[11px]">
          <span className="px-2 py-0.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#F4EFEA] dark:bg-[#21262D]">
            {shuffleQuestions ? '✓ Shuffle Qs' : 'Fixed Q Order'}
          </span>
          <span className="px-2 py-0.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#F4EFEA] dark:bg-[#21262D]">
            {shuffleOptions ? '✓ Shuffle Opts' : 'Fixed Opts'}
          </span>
          <span className="px-2 py-0.5 border border-[#C88A2D]/40 bg-[#FBF3E4] dark:bg-[#C88A2D]/15 text-[#8A5A12] dark:text-[#C88A2D]">
            {resultMode === 'IMMEDIATE'
              ? 'Result: Immediate'
              : resultMode === 'DELAY'
              ? `Result: +${resultDelayMinutes}m Timer`
              : `Result: ${resultReleaseAt ? new Date(resultReleaseAt).toLocaleString() : 'Scheduled'}`}
          </span>
        </div>
      </div>

      {errorBanner && (
        <div
          role="alert"
          aria-live="polite"
          className="bg-[#FDF0F0] dark:bg-[#A83232]/20 border-b border-[#A83232] px-6 py-2.5 flex items-center justify-between text-xs text-[#A83232] dark:text-[#F87171] shrink-0"
        >
          <div className="flex items-center gap-2 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="p-0.5 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      {activeTab === 'CURATOR' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Mobile 3-Pane Switcher */}
          <div
            className="lg:hidden grid grid-cols-3 border-b border-[#DCD6CD] dark:border-[#2E323B] bg-[#F4EFEA] dark:bg-[#1D2026] shrink-0 font-mono text-[11px]"
            role="tablist"
            aria-label="Curator Panels"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileCuratorPane === 'SECTIONS'}
              onClick={() => setMobileCuratorPane('SECTIONS')}
              className={`min-h-11 px-2 py-2 font-bold uppercase tracking-wider border-r border-[#DCD6CD] dark:border-[#2E323B] transition cursor-pointer ${
                mobileCuratorPane === 'SECTIONS'
                  ? 'bg-[#1A2B4C] text-white'
                  : 'text-[#575A65] dark:text-[#8E929E]'
              }`}
            >
              Sections ({sections.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileCuratorPane === 'QUESTIONS'}
              onClick={() => setMobileCuratorPane('QUESTIONS')}
              className={`min-h-11 px-2 py-2 font-bold uppercase tracking-wider border-r border-[#DCD6CD] dark:border-[#2E323B] transition cursor-pointer ${
                mobileCuratorPane === 'QUESTIONS'
                  ? 'bg-[#1A2B4C] text-white'
                  : 'text-[#575A65] dark:text-[#8E929E]'
              }`}
            >
              Questions ({pagination.total})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileCuratorPane === 'QUEUE'}
              onClick={() => setMobileCuratorPane('QUEUE')}
              className={`min-h-11 px-2 py-2 font-bold uppercase tracking-wider transition cursor-pointer ${
                mobileCuratorPane === 'QUEUE'
                  ? 'bg-[#1A2B4C] text-white'
                  : 'text-[#575A65] dark:text-[#8E929E]'
              }`}
            >
              Queue ({activeSection?.selectedQuestions.length || 0})
            </button>
          </div>

          {/* LEFT RAIL: Sections */}
          <aside
            className={`${
              mobileCuratorPane === 'SECTIONS' ? 'flex flex-1 min-h-0' : 'hidden'
            } lg:flex w-full lg:w-72 shrink-0 bg-white dark:bg-[#161B22] border-b lg:border-b-0 lg:border-r border-[#DCD6CD] dark:border-[#2E323B] flex-col overflow-hidden`}
          >
            <div className="p-3 border-b border-[#DCD6CD] dark:border-[#2E323B] flex items-center justify-between bg-[#F4EFEA] dark:bg-[#1D2026]">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider">
                Subject Sections ({sections.length})
              </h2>
              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-1 bg-[#1A2B4C] text-white border border-[#1C1D21] btn-tactile"
              >
                <Plus className="w-3 h-3 text-[#C88A2D]" />
                <span>ADD</span>
              </button>
            </div>

            {/* Section List */}
            <div className="p-2 space-y-1.5 overflow-y-auto max-h-44 lg:max-h-60 border-b border-[#DCD6CD] dark:border-[#2E323B]">
              {sections.map((sec, idx) => {
                const isActive = idx === activeSectionIdx;
                return (
                  <div
                    key={idx}
                    onClick={() => setActiveSectionIdx(idx)}
                    className={`p-2.5 border cursor-pointer transition flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-[#1A2B4C] text-white border-[#1C1D21] shadow-tactile'
                        : 'bg-[#FBF9F5] dark:bg-[#21262D] border-[#DCD6CD] dark:border-[#2E323B] hover:border-[#C88A2D]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-serif font-bold text-xs truncate">{sec.name}</div>
                      <div
                        className={`font-mono text-[10px] mt-0.5 ${
                          isActive ? 'text-[#C88A2D]' : 'text-[#575A65] dark:text-[#8E929E]'
                        }`}
                      >
                        {sec.selectedQuestions.length} Qs ·{' '}
                        {sec.selectedQuestions.length * sec.marksPerQuestion} Marks
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                        title="Move Section Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        className="p-1 opacity-70 hover:opacity-100 disabled:opacity-25 cursor-pointer"
                        title="Move Section Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(idx)}
                        className="p-1 opacity-70 hover:text-[#A83232] cursor-pointer"
                        title="Remove Section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Active Section Settings */}
            {activeSection && (
              <div className="p-3 space-y-3 overflow-y-auto flex-1 text-xs">
                <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#575A65] dark:text-[#8E929E]">
                  Active Section Parameters
                </div>

                <div>
                  <label htmlFor="sec-subject" className="block font-semibold mb-1">
                    Subject
                  </label>
                  <select
                    id="sec-subject"
                    value={activeSection.subjectId}
                    onChange={(e) => {
                      const sub = subjects.find((s) => s.id === e.target.value);
                      updateActiveSection({
                        subjectId: e.target.value,
                        name: sub ? `${sub.name} Section` : activeSection.name,
                        selectedQuestions: [],
                      });
                    }}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#0E1117] px-2.5 py-1.5 text-xs"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sec-name" className="block font-semibold mb-1">
                    Section Name
                  </label>
                  <input
                    id="sec-name"
                    type="text"
                    value={activeSection.name}
                    onChange={(e) => updateActiveSection({ name: e.target.value })}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#0E1117] px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="sec-marks" className="block font-semibold mb-1">
                      Marks (+)
                    </label>
                    <input
                      id="sec-marks"
                      type="number"
                      min="0"
                      step="0.5"
                      value={activeSection.marksPerQuestion}
                      onChange={(e) =>
                        updateActiveSection({ marksPerQuestion: Number(e.target.value) })
                      }
                      className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#0E1117] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label htmlFor="sec-neg" className="block font-semibold mb-1">
                      Negative (-)
                    </label>
                    <input
                      id="sec-neg"
                      type="number"
                      min="0"
                      step="0.25"
                      value={activeSection.negativeMarksPerQuestion}
                      onChange={(e) =>
                        updateActiveSection({ negativeMarksPerQuestion: Number(e.target.value) })
                      }
                      className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#0E1117] px-2.5 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={activeSection.allowSectionJump}
                    onChange={(e) => updateActiveSection({ allowSectionJump: e.target.checked })}
                    className="accent-[#1A2B4C]"
                  />
                  <span className="font-medium">Allow Section Jump</span>
                </label>
              </div>
            )}
          </aside>

          {/* CENTER PANE: Rich Question Browser & Topic Picker */}
          <section
            className={`${
              mobileCuratorPane === 'QUESTIONS' ? 'flex' : 'hidden'
            } lg:flex flex-1 min-w-0 min-h-0 flex-col overflow-hidden bg-[#FBF9F5] dark:bg-[#0E1117]`}
          >
            {/* Filter Toolbar */}
            <search className="p-2.5 sm:p-3 bg-white dark:bg-[#161B22] border-b border-[#DCD6CD] dark:border-[#2E323B] space-y-2 shrink-0">
              <div className="flex items-center gap-2 sm:hidden">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[#8E929E] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search questions..."
                    aria-label="Search questions"
                    className="w-full pl-8 pr-3 py-2 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowMobileFilters((v) => !v)}
                  aria-expanded={showMobileFilters}
                  className={`min-h-9 px-3 py-1.5 text-xs font-mono font-bold border shrink-0 cursor-pointer ${
                    showMobileFilters || chapterFilter || typeFilter || difficultyFilter
                      ? 'bg-[#1A2B4C] text-white border-[#1C1D21]'
                      : 'bg-[#F4EFEA] dark:bg-[#21262D] text-[#1C1D21] dark:text-[#E6E8EC] border-[#DCD6CD] dark:border-[#2E323B]'
                  }`}
                >
                  Filters
                </button>
              </div>

              <div
                className={`${
                  showMobileFilters ? 'grid' : 'hidden'
                } sm:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs`}
              >
                {/* Search (desktop/tablet) */}
                <div className="hidden sm:block lg:col-span-2 relative">
                  <Search className="w-3.5 h-3.5 text-[#8E929E] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search question text or tags..."
                    aria-label="Search questions"
                    className="w-full pl-8 pr-3 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-xs"
                  />
                </div>

                {/* Topic / Chapter Filter */}
                <div>
                  <select
                    aria-label="Filter by Topic or Chapter"
                    value={chapterFilter}
                    onChange={(e) => {
                      setChapterFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-xs"
                  >
                    <option value="">All Topics / Chapters</option>
                    {(activeSubject?.chapters || []).map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Type Filter */}
                <div>
                  <select
                    aria-label="Filter by Question Type"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-xs"
                  >
                    <option value="">All Types</option>
                    <option value="SINGLE_CHOICE">Single Choice</option>
                    <option value="MULTIPLE_CHOICE">Multiple Choice</option>
                    <option value="NUMERICAL">Numerical</option>
                  </select>
                </div>

                {/* Difficulty Filter */}
                <div>
                  <select
                    aria-label="Filter by Difficulty"
                    value={difficultyFilter}
                    onChange={(e) => {
                      setDifficultyFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-2.5 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-xs"
                  >
                    <option value="">All Difficulties</option>
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              {/* Smart Auto-Pick Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-mono">
                <span className="text-[#575A65] dark:text-[#8E929E]">
                  Showing <strong className="text-[#1C1D21] dark:text-white">{browserQuestions.length}</strong> of{' '}
                  <strong className="text-[#1C1D21] dark:text-white">{pagination.total}</strong> questions in{' '}
                  <span className="text-[#1A2B4C] dark:text-[#C88A2D] font-bold">
                    {activeSubject?.name || 'Subject'}
                  </span>
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="text-[#575A65] dark:text-[#8E929E]">Auto-pick</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={autoPickCount}
                    onChange={(e) => setAutoPickCount(Number(e.target.value))}
                    aria-label="Number of questions to auto-pick"
                    className="w-14 px-2 py-0.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] text-center"
                  />
                  <button
                    type="button"
                    onClick={handleAutoPick}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FBF3E4] dark:bg-[#C88A2D]/20 text-[#8A5A12] dark:text-[#C88A2D] border border-[#C88A2D]/50 hover:bg-[#C88A2D] hover:text-[#1C1D21] font-bold transition cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>PICK MATCHING</span>
                  </button>
                </div>
              </div>
            </search>

            {/* Full Question Cards List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {isLoadingQuestions ? (
                <div className="p-12 text-center">
                  <div className="w-6 h-6 border-2 border-[#1A2B4C] dark:border-[#C88A2D] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="font-mono text-xs text-[#575A65] dark:text-[#8E929E]">
                    Loading Question Bank...
                  </p>
                </div>
              ) : browserQuestions.length === 0 ? (
                <div className="bg-white dark:bg-[#161B22] border border-[#DCD6CD] dark:border-[#2E323B] p-12 text-center">
                  <BookOpen className="w-8 h-8 text-[#8E929E] mx-auto mb-2" />
                  <p className="font-serif font-bold text-sm">No questions match your filters</p>
                  <p className="text-xs text-[#575A65] dark:text-[#8E929E] mt-1">
                    Try clearing the topic/chapter or search filter.
                  </p>
                </div>
              ) : (
                browserQuestions.map((q) => {
                  const isSelected = selectedIdsSet.has(q.id);
                  const optionsList = Array.isArray(q.options) ? q.options : [];
                  return (
                    <article
                      key={q.id}
                      className={`border p-4 transition ${
                        isSelected
                          ? 'bg-[#EBF5F0] dark:bg-[#236B47]/15 border-[#236B47] shadow-tactile'
                          : 'bg-white dark:bg-[#161B22] border-[#DCD6CD] dark:border-[#2E323B] hover:border-[#C88A2D]'
                      }`}
                    >
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-3 mb-2.5">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                          <span className="px-2 py-0.5 bg-[#1A2B4C] text-white font-bold">
                            {q.type.replace('_', ' ')}
                          </span>
                          <span
                            className={`px-2 py-0.5 border font-bold ${
                              q.difficulty === 'EASY'
                                ? 'bg-[#EBF5F0] text-[#236B47] border-[#236B47]/30'
                                : q.difficulty === 'HARD'
                                ? 'bg-[#FDF0F0] text-[#A83232] border-[#A83232]/30'
                                : 'bg-[#FBF3E4] text-[#8A5A12] border-[#C88A2D]/40'
                            }`}
                          >
                            {q.difficulty}
                          </span>
                          {q.chapter?.name && (
                            <span className="px-2 py-0.5 bg-[#F4EFEA] dark:bg-[#21262D] border border-[#DCD6CD] dark:border-[#2E323B] text-[#575A65] dark:text-[#8E929E]">
                              Topic: {q.chapter.name}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleQuestion(q)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono font-bold border btn-tactile shrink-0 ${
                            isSelected
                              ? 'bg-[#236B47] text-white border-[#1C1D21]'
                              : 'bg-white dark:bg-[#21262D] text-[#1A2B4C] dark:text-[#C88A2D] border-[#1C1D21] dark:border-[#C88A2D]/50 hover:bg-[#1A2B4C] hover:text-white'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>SELECTED</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>ADD</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Full Question Text with Math Rendering */}
                      <div className="text-sm leading-relaxed text-[#1C1D21] dark:text-[#FBF9F5] mb-3">
                        <MathRenderer content={q.text} />
                      </div>

                      {/* Question Diagram / Image */}
                      {q.imageUrl && (
                        <figure className="mb-3 max-w-md border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] p-2">
                          <img
                            src={q.imageUrl}
                            alt="Question diagram"
                            className="mx-auto block max-h-56 object-contain"
                            loading="lazy"
                          />
                        </figure>
                      )}

                      {/* Options / Answer Choices Preview */}
                      {optionsList.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-[#DCD6CD]/60 dark:border-[#2E323B]">
                          {optionsList.map((opt, optIdx) => {
                            const correct = isOptionCorrect(q, optIdx);
                            const letter = String.fromCharCode(65 + optIdx);
                            const optText = formatOptionLabel(opt);
                            const optImage = getOptionImageUrl(opt);
                            return (
                              <div
                                key={optIdx}
                                className={`flex items-start gap-2 px-2.5 py-1.5 text-xs border ${
                                  correct
                                    ? 'bg-[#EBF5F0] dark:bg-[#236B47]/25 border-[#236B47]/60 text-[#1C1D21] dark:text-white font-medium'
                                    : 'bg-[#F4EFEA]/60 dark:bg-[#0E1117]/60 border-[#DCD6CD] dark:border-[#2E323B] text-[#575A65] dark:text-[#E6E8EC]'
                                }`}
                              >
                                <span
                                  className={`font-mono font-bold shrink-0 ${
                                    correct ? 'text-[#236B47] dark:text-[#4ADE80]' : 'text-[#8E929E]'
                                  }`}
                                >
                                  ({letter})
                                </span>
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  {optText && <MathRenderer content={optText} inline />}
                                  {optImage && (
                                    <div className="bg-white p-1 border border-[#DCD6CD] inline-block">
                                      <img
                                        src={optImage}
                                        alt={`Option ${letter} diagram`}
                                        className="max-h-32 max-w-full object-contain"
                                        loading="lazy"
                                      />
                                    </div>
                                  )}
                                </div>
                                {correct && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#236B47] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[#DCD6CD]/60 dark:border-[#2E323B] font-mono text-xs text-[#236B47] dark:text-[#4ADE80]">
                          Numerical Answer: <strong>{String(q.correctAnswer)}</strong>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {/* Pagination Footer */}
            {pagination.totalPages > 1 && (
              <div className="px-4 py-2.5 bg-white dark:bg-[#161B22] border-t border-[#DCD6CD] dark:border-[#2E323B] flex items-center justify-between text-xs font-mono shrink-0">
                <span className="text-[#575A65] dark:text-[#8E929E]">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1 border border-[#DCD6CD] dark:border-[#2E323B] disabled:opacity-40 hover:bg-[#F4EFEA] dark:hover:bg-[#21262D] cursor-pointer"
                  >
                    PREV
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="px-3 py-1 border border-[#DCD6CD] dark:border-[#2E323B] disabled:opacity-40 hover:bg-[#F4EFEA] dark:hover:bg-[#21262D] cursor-pointer"
                  >
                    NEXT
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* RIGHT RAIL: Selected Questions Queue */}
          <aside
            className={`${
              mobileCuratorPane === 'QUEUE' ? 'flex flex-1 min-h-0' : 'hidden'
            } lg:flex w-full lg:w-80 shrink-0 bg-white dark:bg-[#161B22] border-t lg:border-t-0 lg:border-l border-[#DCD6CD] dark:border-[#2E323B] flex-col overflow-hidden`}
          >
            <div className="p-3 border-b border-[#DCD6CD] dark:border-[#2E323B] flex items-center justify-between bg-[#F4EFEA] dark:bg-[#1D2026]">
              <div>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider">
                  Section Queue ({activeSection?.selectedQuestions.length || 0})
                </h2>
                <p className="font-mono text-[10px] text-[#575A65] dark:text-[#8E929E]">
                  {(activeSection?.selectedQuestions.length || 0) *
                    (activeSection?.marksPerQuestion || 0)}{' '}
                  Marks
                </p>
              </div>
              {activeSection && activeSection.selectedQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => updateActiveSection({ selectedQuestions: [] })}
                  className="text-[10px] font-mono text-[#A83232] hover:underline cursor-pointer"
                >
                  CLEAR ALL
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {!activeSection || activeSection.selectedQuestions.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#8E929E]">
                  Click <strong>ADD</strong> on any question in the bank to include it in this section.
                </div>
              ) : (
                activeSection.selectedQuestions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="p-2.5 bg-[#FBF9F5] dark:bg-[#21262D] border border-[#DCD6CD] dark:border-[#2E323B] flex items-start gap-2 text-xs"
                  >
                    <span className="font-mono text-[10px] font-bold bg-[#1A2B4C] text-white px-1.5 py-0.5 shrink-0">
                      #{qIdx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-[#1C1D21] dark:text-[#FBF9F5]">
                        <MathRenderer content={q.text} inline />
                      </div>
                      <div className="font-mono text-[10px] text-[#8E929E] mt-1">
                        {q.chapter?.name || q.type}
                      </div>
                    </div>
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSelectedQuestion(qIdx, -1)}
                        disabled={qIdx === 0}
                        className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSelectedQuestion(qIdx, 1)}
                        disabled={qIdx === activeSection.selectedQuestions.length - 1}
                        className="p-0.5 opacity-60 hover:opacity-100 disabled:opacity-20 cursor-pointer"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleQuestion(q)}
                        className="p-0.5 text-[#A83232] hover:opacity-80 cursor-pointer"
                        title="Remove"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* TAB 2: Settings, Shuffling & Result Policy */
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSave();
            }}
            className="max-w-4xl mx-auto space-y-5 sm:space-y-6 text-xs"
          >
            {/* Basic Details */}
            <fieldset className="bg-white dark:bg-[#161B22] border border-[#DCD6CD] dark:border-[#2E323B] p-3.5 sm:p-5 shadow-tactile space-y-4">
              <legend className="font-mono text-xs font-bold uppercase tracking-wider px-2 bg-[#1A2B4C] text-white">
                General Examination Parameters
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="settings-title" className="block font-semibold mb-1">
                    Examination Title <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="settings-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. MHT-CET Full Length Mock Test 01"
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="settings-duration" className="block font-semibold mb-1">
                    Duration (Minutes) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="settings-duration"
                    type="number"
                    required
                    min="1"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="settings-desc" className="block font-semibold mb-1">
                  Description & Candidate Instructions
                </label>
                <textarea
                  id="settings-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions displayed to candidates before starting..."
                  className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] p-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="settings-env" className="block font-semibold mb-1">
                    Exam Environment Mode
                  </label>
                  <select
                    id="settings-env"
                    value={examEnv}
                    onChange={(e) => setExamEnv(e.target.value as ExamEnvironment)}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] px-3 py-2 text-xs"
                  >
                    <option value="FULLSCREEN_BROWSER">Fullscreen Browser (Proctored)</option>
                    <option value="STANDARD_BROWSER">Standard Browser</option>
                    <option value="KIOSK_CLIENT">Kiosk / Dedicated Client</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="settings-start" className="block font-semibold mb-1">
                    Scheduled Start (Optional)
                  </label>
                  <input
                    id="settings-start"
                    type="datetime-local"
                    value={scheduledStart}
                    onChange={(e) => setScheduledStart(e.target.value)}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="settings-end" className="block font-semibold mb-1">
                    Scheduled End (Optional)
                  </label>
                  <input
                    id="settings-end"
                    type="datetime-local"
                    value={scheduledEnd}
                    onChange={(e) => setScheduledEnd(e.target.value)}
                    className="w-full border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            </fieldset>

            {/* Result Release Policy */}
            <fieldset className="bg-white dark:bg-[#161B22] border border-[#DCD6CD] dark:border-[#2E323B] p-5 shadow-tactile space-y-4">
              <legend className="font-mono text-xs font-bold uppercase tracking-wider px-2 bg-[#1A2B4C] text-white">
                Result Release Timer & Schedule
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <label
                  className={`p-3.5 border cursor-pointer transition flex flex-col gap-1.5 ${
                    resultMode === 'IMMEDIATE'
                      ? 'bg-[#EBF5F0] dark:bg-[#236B47]/20 border-[#236B47]'
                      : 'bg-[#FBF9F5] dark:bg-[#0E1117] border-[#DCD6CD] dark:border-[#2E323B]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <input
                      type="radio"
                      name="resultMode"
                      value="IMMEDIATE"
                      checked={resultMode === 'IMMEDIATE'}
                      onChange={() => setResultMode('IMMEDIATE')}
                    />
                    <span>Show Immediately</span>
                  </div>
                  <p className="text-[11px] text-[#575A65] dark:text-[#8E929E]">
                    Candidates view their scorecard immediately upon submission.
                  </p>
                </label>

                <label
                  className={`p-3.5 border cursor-pointer transition flex flex-col gap-1.5 ${
                    resultMode === 'DELAY'
                      ? 'bg-[#FBF3E4] dark:bg-[#C88A2D]/15 border-[#C88A2D]'
                      : 'bg-[#FBF9F5] dark:bg-[#0E1117] border-[#DCD6CD] dark:border-[#2E323B]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <input
                      type="radio"
                      name="resultMode"
                      value="DELAY"
                      checked={resultMode === 'DELAY'}
                      onChange={() => setResultMode('DELAY')}
                    />
                    <Clock className="w-3.5 h-3.5 text-[#C88A2D]" />
                    <span>Countdown Timer</span>
                  </div>
                  <p className="text-[11px] text-[#575A65] dark:text-[#8E929E]">
                    Results unlock automatically after a fixed delay post-submission.
                  </p>
                </label>

                <label
                  className={`p-3.5 border cursor-pointer transition flex flex-col gap-1.5 ${
                    resultMode === 'SCHEDULED'
                      ? 'bg-[#FBF3E4] dark:bg-[#C88A2D]/15 border-[#C88A2D]'
                      : 'bg-[#FBF9F5] dark:bg-[#0E1117] border-[#DCD6CD] dark:border-[#2E323B]'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <input
                      type="radio"
                      name="resultMode"
                      value="SCHEDULED"
                      checked={resultMode === 'SCHEDULED'}
                      onChange={() => setResultMode('SCHEDULED')}
                    />
                    <Calendar className="w-3.5 h-3.5 text-[#C88A2D]" />
                    <span>Specific Date & Time</span>
                  </div>
                  <p className="text-[11px] text-[#575A65] dark:text-[#8E929E]">
                    Results stay locked until the scheduled release date and time.
                  </p>
                </label>
              </div>

              {resultMode === 'DELAY' && (
                <div className="p-3.5 bg-[#F4EFEA] dark:bg-[#0E1117] border border-[#DCD6CD] dark:border-[#2E323B] flex flex-wrap items-center gap-3">
                  <label htmlFor="delay-mins" className="font-semibold">
                    Release results after (minutes):
                  </label>
                  <input
                    id="delay-mins"
                    type="number"
                    min="1"
                    value={resultDelayMinutes}
                    onChange={(e) => setResultDelayMinutes(Number(e.target.value))}
                    className="w-24 px-2.5 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#161B22] font-mono"
                  />
                  <div className="flex items-center gap-1.5 font-mono text-[11px]">
                    {[15, 30, 60, 120, 1440].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setResultDelayMinutes(m)}
                        className={`px-2 py-1 border cursor-pointer ${
                          resultDelayMinutes === m
                            ? 'bg-[#1A2B4C] text-white border-[#1C1D21]'
                            : 'bg-white dark:bg-[#161B22] border-[#DCD6CD] dark:border-[#2E323B]'
                        }`}
                      >
                        {m >= 60 ? `${m / 60}h` : `${m}m`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {resultMode === 'SCHEDULED' && (
                <div className="p-3.5 bg-[#F4EFEA] dark:bg-[#0E1117] border border-[#DCD6CD] dark:border-[#2E323B] flex flex-wrap items-center gap-3">
                  <label htmlFor="release-at" className="font-semibold">
                    Release Date & Time:
                  </label>
                  <input
                    id="release-at"
                    type="datetime-local"
                    value={resultReleaseAt}
                    onChange={(e) => setResultReleaseAt(e.target.value)}
                    className="w-full sm:w-auto px-3 py-1.5 border border-[#DCD6CD] dark:border-[#2E323B] bg-white dark:bg-[#161B22] font-mono"
                  />
                </div>
              )}
            </fieldset>

            {/* Randomization & Student Controls */}
            <fieldset className="bg-white dark:bg-[#161B22] border border-[#DCD6CD] dark:border-[#2E323B] p-5 shadow-tactile space-y-3">
              <legend className="font-mono text-xs font-bold uppercase tracking-wider px-2 bg-[#1A2B4C] text-white">
                Per-Student Randomization & Review
              </legend>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="p-3 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleQuestions}
                    onChange={(e) => setShuffleQuestions(e.target.checked)}
                    className="mt-0.5 accent-[#1A2B4C]"
                  />
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 text-[#C88A2D]" />
                      <span>Shuffle Questions</span>
                    </div>
                    <p className="text-[11px] text-[#575A65] dark:text-[#8E929E] mt-0.5">
                      Every student gets a unique question order within each section.
                    </p>
                  </div>
                </label>

                <label className="p-3 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="mt-0.5 accent-[#1A2B4C]"
                  />
                  <div>
                    <div className="font-bold flex items-center gap-1.5">
                      <Shuffle className="w-3.5 h-3.5 text-[#C88A2D]" />
                      <span>Shuffle Options</span>
                    </div>
                    <p className="text-[11px] text-[#575A65] dark:text-[#8E929E] mt-0.5">
                      Every student gets randomized answer choices for MCQ questions.
                    </p>
                  </div>
                </label>

                <label className="p-3 border border-[#DCD6CD] dark:border-[#2E323B] bg-[#FBF9F5] dark:bg-[#0E1117] flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowReview}
                    onChange={(e) => setAllowReview(e.target.checked)}
                    className="mt-0.5 accent-[#1A2B4C]"
                  />
                  <div>
                    <div className="font-bold">Allow Answer Review</div>
                    <p className="text-[11px] text-[#575A65] dark:text-[#8E929E] mt-0.5">
                      Permit candidates to mark questions for review during the test.
                    </p>
                  </div>
                </label>
              </div>
            </fieldset>
          </form>
        </div>
      )}
    </div>
  );
};

export default ExamBuilderPage;
