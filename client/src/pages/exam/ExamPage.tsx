import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/client';
import type { ExamSection, Question, Answer, SaveAnswerInput } from '../../types';
import { useExamTimer } from '../../hooks/useExamTimer';
import { useExamIntegrity } from '../../hooks/useExamIntegrity';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

import ExamHeader from '../../components/exam/ExamHeader';
import SectionTabs from '../../components/exam/SectionTabs';
import QuestionDisplay from '../../components/exam/QuestionDisplay';
import OptionList from '../../components/exam/OptionList';
import NumericalInput from '../../components/exam/NumericalInput';
import QuestionPalette from '../../components/exam/QuestionPalette';
import ExamNavigation from '../../components/exam/ExamNavigation';
import SubmitConfirmModal from '../../components/exam/SubmitConfirmModal';
import IntegrityWarningModal from '../../components/exam/IntegrityWarningModal';
import ConnectionStatus from '../../components/exam/ConnectionStatus';
import QuestionPaperModal from '../../components/exam/QuestionPaperModal';
import InstructionsModal from '../../components/exam/InstructionsModal';

export const ExamPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();

  // Loading & Error States
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Attempt Data
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [examTitle, setExamTitle] = useState<string>('');
  const [sections, setSections] = useState<ExamSection[]>([]);
  const [serverEndTime, setServerEndTime] = useState<string | null>(null);

  // Navigation state within test
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // Utilities state
  const [fontSize, setFontSize] = useState<'small' | 'normal' | 'large'>('normal');
  const [liveQuestionSeconds, setLiveQuestionSeconds] = useState(0);

  // Answers Map: questionId -> Answer state
  const [answersMap, setAnswersMap] = useState<Map<string, Answer | any>>(new Map());
  const answersMapRef = useRef(answersMap);
  answersMapRef.current = answersMap;

  // Modal states
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isQuestionPaperOpen, setIsQuestionPaperOpen] = useState(false);
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);
  const [isMobilePaletteOpen, setIsMobilePaletteOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Track time spent per question & numerical debounce
  const questionStartTime = useRef<number>(Date.now());
  const numericalDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1. Network & Offline sync hook
  const { isOnline, isSyncing, pendingSyncCount, queueAnswer } = useNetworkStatus({
    attemptId: attemptId || undefined,
  });

  // 2. Timer hook
  const handleTimeExpired = useCallback(async () => {
    if (!attemptId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await api.post(`/attempts/${attemptId}/submit`, { isAutoSubmit: true });
      // Mark assignment as completed so it disappears from Assigned Tests tab
      if (examId) await api.post('/tests/complete', { examId }).catch(() => {});
      navigate(`/student/results/${attemptId}`, { replace: true });
    } catch {
      navigate('/student/dashboard', { replace: true });
    }
  }, [attemptId, examId, isSubmitting, navigate]);

  const { formattedTime, isLowTime, isCriticalTime } = useExamTimer({
    initialRemainingSeconds: 3600,
    serverEndTime,
    onTimeExpired: handleTimeExpired,
  });

  // 3. Integrity Monitoring & Anti-Cheat Enforcement hook
  const handleAutoSubmitIntegrity = useCallback(
    async (_reason?: string) => {
      if (!attemptId || isSubmitting) return;
      setIsSubmitting(true);
      try {
        await api.post(`/attempts/${attemptId}/submit`, {
          isAutoSubmit: true,
        });
        // Mark assignment as completed so it disappears from Assigned Tests tab
        if (examId) await api.post('/tests/complete', { examId }).catch(() => {});
        navigate(`/student/results/${attemptId}`, { replace: true });
      } catch {
        navigate('/student/dashboard', { replace: true });
      }
    },
    [attemptId, examId, isSubmitting, navigate]
  );

  const {
    isLocked,
    hasStartedFullscreen,
    strikesCount,
    maxStrikes,
    activeViolation,
    enterFullscreen,
    isAbsent,
    exitSecondsRemaining,
  } = useExamIntegrity({
    attemptId: attemptId || undefined,
    isEnabled: true,
    maxStrikes: 3,
    absentTimeoutSeconds: 300,
    onAutoSubmit: handleAutoSubmitIntegrity,
  });

  // 4. Initialize or Resume Examination Attempt
  useEffect(() => {
    const initAttempt = async () => {
      if (!examId) return;
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const res = await api.post('/attempts/start', {
          examId,
          examEnvironment: 'FULLSCREEN_BROWSER',
          userAgent: navigator.userAgent,
        });

        const { attempt, exam, answers } = res.data;
        setAttemptId(attempt.id);
        setExamTitle(exam.title);
        setSections(exam.sections || []);
        setServerEndTime(attempt.serverEndTime);

        const initialMap = new Map<string, any>();
        if (answers && Array.isArray(answers)) {
          answers.forEach((ans: any) => {
            initialMap.set(ans.questionId, ans);
          });
        }
        setAnswersMap(initialMap);
      } catch (err: any) {
        setErrorMessage(
          err.response?.data?.error || 'Failed to initialize examination session.'
        );
      } finally {
        setIsLoading(false);
      }
    };

    initAttempt();
  }, [examId]);

  // Current active section and question
  const currentSection = sections[currentSectionIndex] || null;
  const currentExamQuestions = currentSection?.questions || [];
  const currentExamQuestion = currentExamQuestions[currentQuestionIndex] || null;
  const currentQuestion: Question | null = currentExamQuestion?.question || null;
  const allowSectionJump = currentSection?.allowSectionJump ?? sections[0]?.allowSectionJump ?? true;

  const currentAnswer = currentQuestion ? answersMap.get(currentQuestion.id) : null;

  // Mark current question as visited & reset per-question timer
  useEffect(() => {
    if (!currentQuestion || !currentExamQuestion || !attemptId) return;

    questionStartTime.current = Date.now();
    const existing = answersMapRef.current.get(currentQuestion.id);
    setLiveQuestionSeconds(existing?.timeSpentSeconds || 0);

    setAnswersMap((prev) => {
      const next = new Map(prev);
      const prevEntry = next.get(currentQuestion.id);
      if (!prevEntry) {
        next.set(currentQuestion.id, {
          questionId: currentQuestion.id,
          examQuestionId: currentExamQuestion.id,
          isVisited: true,
          isMarkedForReview: false,
          selectedOptions: null,
          numericalAnswer: null,
          timeSpentSeconds: 0,
        });
      } else if (!prevEntry.isVisited) {
        next.set(currentQuestion.id, { ...prevEntry, isVisited: true });
      }
      return next;
    });

    const tick = setInterval(() => {
      setLiveQuestionSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(tick);
      if (numericalDebounceRef.current) {
        clearTimeout(numericalDebounceRef.current);
        numericalDebounceRef.current = null;
      }
    };
  }, [currentSectionIndex, currentQuestionIndex, currentQuestion?.id, currentExamQuestion, attemptId]);

  // Sync a payload to the backend (or offline queue)
  const syncPayload = useCallback(
    async (payload: SaveAnswerInput) => {
      if (!attemptId) return;
      if (navigator.onLine) {
        try {
          await api.post(`/attempts/${attemptId}/answer`, payload);
        } catch {
          queueAnswer(payload);
        }
      } else {
        queueAnswer(payload);
      }
    },
    [attemptId, queueAnswer]
  );

  // Persist current question response (optionally overriding mark status)
  const saveCurrentResponse = useCallback(
    async (markOverride?: boolean) => {
      if (!currentQuestion || !currentExamQuestion || !attemptId) return;

      const deltaSeconds = Math.floor((Date.now() - questionStartTime.current) / 1000);
      questionStartTime.current = Date.now();

      const existing = answersMapRef.current.get(currentQuestion.id) || {};
      const totalSpent = Math.max(1, (existing.timeSpentSeconds || 0) + deltaSeconds);

      const payload: SaveAnswerInput = {
        questionId: currentQuestion.id,
        examQuestionId: currentExamQuestion.id,
        selectedOptions: existing.selectedOptions ?? null,
        numericalAnswer: existing.numericalAnswer ?? null,
        isMarkedForReview:
          markOverride !== undefined ? markOverride : !!existing.isMarkedForReview,
        isVisited: true,
        timeSpentSeconds: totalSpent,
      };

      setAnswersMap((prev) => {
        const next = new Map(prev);
        next.set(currentQuestion.id, { ...existing, ...payload });
        return next;
      });

      await syncPayload(payload);
    },
    [currentQuestion, currentExamQuestion, attemptId, syncPayload]
  );

  // Auto-save on option selection while preserving existing Review flag
  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (!currentQuestion || !currentExamQuestion) return;

      const existing = answersMapRef.current.get(currentQuestion.id) || {};
      let selectedOptions: number[];

      if (currentQuestion.type === 'SINGLE_CHOICE') {
        selectedOptions = [optIdx];
      } else {
        const arr = Array.isArray(existing.selectedOptions)
          ? [...existing.selectedOptions]
          : [];
        const pos = arr.indexOf(optIdx);
        if (pos > -1) arr.splice(pos, 1);
        else arr.push(optIdx);
        selectedOptions = arr;
      }

      const payload: SaveAnswerInput = {
        questionId: currentQuestion.id,
        examQuestionId: currentExamQuestion.id,
        selectedOptions,
        numericalAnswer: existing.numericalAnswer ?? null,
        isMarkedForReview: !!existing.isMarkedForReview,
        isVisited: true,
        timeSpentSeconds: Math.max(1, existing.timeSpentSeconds || 1),
      };

      setAnswersMap((prev) => {
        const next = new Map(prev);
        next.set(currentQuestion.id, { ...existing, ...payload });
        return next;
      });

      void syncPayload(payload);
    },
    [currentQuestion, currentExamQuestion, syncPayload]
  );

  // Debounced auto-save on numerical input while preserving Review flag
  const handleNumericalChange = useCallback(
    (num: number | null) => {
      if (!currentQuestion || !currentExamQuestion) return;

      const existing = answersMapRef.current.get(currentQuestion.id) || {};
      const payload: SaveAnswerInput = {
        questionId: currentQuestion.id,
        examQuestionId: currentExamQuestion.id,
        selectedOptions: existing.selectedOptions ?? null,
        numericalAnswer: num,
        isMarkedForReview: !!existing.isMarkedForReview,
        isVisited: true,
        timeSpentSeconds: Math.max(1, existing.timeSpentSeconds || 1),
      };

      setAnswersMap((prev) => {
        const next = new Map(prev);
        next.set(currentQuestion.id, { ...existing, ...payload });
        return next;
      });

      if (numericalDebounceRef.current) {
        clearTimeout(numericalDebounceRef.current);
      }
      numericalDebounceRef.current = setTimeout(() => {
        void syncPayload(payload);
      }, 450);
    },
    [currentQuestion, currentExamQuestion, syncPayload]
  );

  // Clear Response & immediately sync to backend
  const handleClearResponse = useCallback(() => {
    if (!currentQuestion || !currentExamQuestion) return;

    if (numericalDebounceRef.current) {
      clearTimeout(numericalDebounceRef.current);
      numericalDebounceRef.current = null;
    }

    const existing = answersMapRef.current.get(currentQuestion.id) || {};
    const payload: SaveAnswerInput = {
      questionId: currentQuestion.id,
      examQuestionId: currentExamQuestion.id,
      selectedOptions: null,
      numericalAnswer: null,
      isMarkedForReview: !!existing.isMarkedForReview,
      isVisited: true,
      timeSpentSeconds: Math.max(1, existing.timeSpentSeconds || 1),
    };

    setAnswersMap((prev) => {
      const next = new Map(prev);
      next.set(currentQuestion.id, { ...existing, ...payload });
      return next;
    });

    void syncPayload(payload);
  }, [currentQuestion, currentExamQuestion, syncPayload]);

  // Navigation Handlers
  const handleNext = useCallback(async () => {
    await saveCurrentResponse();

    if (currentQuestionIndex < currentExamQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else if (currentSectionIndex < sections.length - 1 && allowSectionJump) {
      setCurrentSectionIndex((prev) => prev + 1);
      setCurrentQuestionIndex(0);
    }
  }, [saveCurrentResponse, currentQuestionIndex, currentExamQuestions.length, currentSectionIndex, sections.length, allowSectionJump]);

  const handleMarkForReviewAndNext = useCallback(async () => {
    await saveCurrentResponse(true);

    if (currentQuestionIndex < currentExamQuestions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else if (currentSectionIndex < sections.length - 1 && allowSectionJump) {
      setCurrentSectionIndex((prev) => prev + 1);
      setCurrentQuestionIndex(0);
    }
  }, [saveCurrentResponse, currentQuestionIndex, currentExamQuestions.length, currentSectionIndex, sections.length, allowSectionJump]);

  const handlePrevious = useCallback(async () => {
    await saveCurrentResponse();

    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    } else if (currentSectionIndex > 0 && allowSectionJump) {
      setCurrentSectionIndex((prev) => prev - 1);
      const prevSectionQuestions = sections[currentSectionIndex - 1]?.questions || [];
      setCurrentQuestionIndex(Math.max(0, prevSectionQuestions.length - 1));
    }
  }, [saveCurrentResponse, currentQuestionIndex, currentSectionIndex, allowSectionJump, sections]);

  const handleDirectJump = useCallback(
    (questionIdx: number) => {
      void saveCurrentResponse();
      setCurrentQuestionIndex(questionIdx);
    },
    [saveCurrentResponse]
  );

  const handleSectionSwitch = useCallback(
    (secIdx: number) => {
      void saveCurrentResponse();
      setCurrentSectionIndex(secIdx);
      setCurrentQuestionIndex(0);
    },
    [saveCurrentResponse]
  );

  const handleJumpFromQuestionPaper = useCallback(
    (secIdx: number, qIdx: number) => {
      void saveCurrentResponse();
      setCurrentSectionIndex(secIdx);
      setCurrentQuestionIndex(qIdx);
    },
    [saveCurrentResponse]
  );

  // Submission handler
  const handleConfirmSubmit = async () => {
    if (!attemptId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await saveCurrentResponse();
      await api.post(`/attempts/${attemptId}/submit`, { isAutoSubmit: false });
      // Mark assignment as completed so it disappears from Assigned Tests tab
      if (examId) await api.post('/tests/complete', { examId }).catch(() => {});
      navigate(`/student/results/${attemptId}`, { replace: true });
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to submit examination.');
      setIsSubmitting(false);
    }
  };

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        isSubmitModalOpen ||
        isQuestionPaperOpen ||
        isInstructionsOpen ||
        isLocked ||
        document.activeElement?.tagName === 'INPUT'
      ) {
        return;
      }

      if (e.key === 'Escape' && isMobilePaletteOpen) {
        setIsMobilePaletteOpen(false);
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        void handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void handlePrevious();
      } else if (['1', '2', '3', '4'].includes(e.key) && currentQuestion?.options) {
        const optIdx = parseInt(e.key, 10) - 1;
        if (optIdx < currentQuestion.options.length) {
          handleSelectOption(optIdx);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isSubmitModalOpen,
    isQuestionPaperOpen,
    isInstructionsOpen,
    isLocked,
    isMobilePaletteOpen,
    currentQuestion,
    handleNext,
    handlePrevious,
    handleSelectOption,
  ]);

  if (isLoading) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[#FBF9F5] p-6 font-sans select-none">
        <div className="w-full max-w-sm rounded-sm border border-[#DCD6CD] bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] font-mono text-xs font-bold text-[#C88A2D]">
            CBT
          </div>
          <h1 className="font-serif text-lg font-bold text-[#1C1D21]">
            Preparing Examination Workspace
          </h1>
          <p className="mt-2 font-mono text-xs text-[#575A65]">
            Synchronizing timer and question paper...
          </p>
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE3D9]">
            <div className="h-full w-3/4 animate-pulse bg-[#1A2B4C]" />
          </div>
        </div>
      </div>
    );
  }

  // Guard: if we have an explicit error, show it. But if currentQuestion is momentarily
  // null (e.g. rapid navigation between sections while state is settling) don't
  // redirect — wait for the next render when sections/questions resolve.
  if (errorMessage) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[#FBF9F5] p-6 font-sans">
        <div className="w-full max-w-md space-y-4 rounded-sm border border-[#DCD6CD] bg-white p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-sm border border-[#A83232]/40 bg-[#FDF0F0] font-mono text-lg font-bold text-[#A83232]">
            !
          </div>
          <h1 className="font-serif text-lg font-bold text-[#1C1D21]">Examination Error</h1>
          <p className="text-xs leading-relaxed text-[#575A65]">{errorMessage}</p>
          <button
            type="button"
            onClick={() => navigate('/student/dashboard')}
            className="w-full rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] py-2.5 font-mono text-xs font-semibold uppercase text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // Sections loaded but currentQuestion is transiently null — show a brief skeleton
  // instead of the error screen so rapid navigation doesn't bounce the user out.
  if (!currentQuestion) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center bg-[#FBF9F5] p-6 font-sans select-none">
        <div className="w-full max-w-sm rounded-sm border border-[#DCD6CD] bg-white p-8 text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] font-mono text-xs font-bold text-[#C88A2D]">
            CBT
          </div>
          <p className="font-mono text-xs text-[#575A65]">Loading question…</p>
          <div className="mt-5 h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE3D9]">
            <div className="h-full w-2/3 animate-pulse bg-[#1A2B4C]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh max-h-dvh flex-col overflow-hidden bg-[#FBF9F5] font-sans select-none">
      {/* 1. Header */}
      <ExamHeader
        examTitle={examTitle}
        formattedTime={formattedTime}
        isLowTime={isLowTime}
        isCriticalTime={isCriticalTime}
        currentSectionName={currentSection?.name}
        strikesCount={strikesCount}
        maxStrikes={maxStrikes}
        fontSize={fontSize}
        onChangeFontSize={setFontSize}
        onOpenQuestionPaper={() => setIsQuestionPaperOpen(true)}
        onOpenInstructions={() => setIsInstructionsOpen(true)}
        onToggleMobilePalette={() => setIsMobilePaletteOpen((prev) => !prev)}
      />

      {/* 2. Section Tabs */}
      <SectionTabs
        sections={sections}
        currentSectionIndex={currentSectionIndex}
        onSelectSection={handleSectionSwitch}
        allowSectionJump={allowSectionJump}
      />

      {/* 3. Main Split Workspace */}
      <div
        className={`relative flex min-h-0 flex-1 overflow-hidden ${
          isLocked ? 'pointer-events-none select-none blur-xs' : ''
        }`}
      >
        <main className="exam-scroll-pane min-w-0 flex-1 overflow-y-auto bg-white p-5 sm:p-8">
          <div className="mx-auto max-w-3xl space-y-6">
            <QuestionDisplay
              question={currentQuestion}
              questionNumber={currentQuestionIndex + 1}
              totalQuestionsInSection={currentExamQuestions.length}
              marks={currentSection?.marksPerQuestion || currentQuestion.marks}
              negativeMarks={
                currentSection?.negativeMarksPerQuestion || currentQuestion.negativeMarks
              }
              timeSpentSeconds={liveQuestionSeconds}
              fontSize={fontSize}
            />

            {currentQuestion.type === 'NUMERICAL' ? (
              <NumericalInput
                value={currentAnswer?.numericalAnswer}
                onChange={handleNumericalChange}
              />
            ) : (
              <OptionList
                options={currentQuestion.options || []}
                type={currentQuestion.type as 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE'}
                selectedOptions={currentAnswer?.selectedOptions}
                onSelectOption={handleSelectOption}
                fontSize={fontSize}
              />
            )}
          </div>
        </main>

        {/* Desktop Sidebar */}
        <div className="hidden shrink-0 lg:flex">
          <QuestionPalette
            questions={currentExamQuestions}
            currentQuestionIndex={currentQuestionIndex}
            answers={answersMap}
            onSelectQuestion={handleDirectJump}
            sectionName={currentSection?.name || 'Section'}
          />
        </div>

        {/* Mobile Slide-Over Palette Drawer */}
        {isMobilePaletteOpen && (
          <div
            className="fixed inset-0 z-40 flex bg-[#1C1D21]/50 lg:hidden"
            onClick={() => setIsMobilePaletteOpen(false)}
          >
            <div
              className="ml-auto flex h-full w-full max-w-xs flex-col border-l border-[#DCD6CD] bg-[#FBF9F5] sm:max-w-sm"
              onClick={(e) => e.stopPropagation()}
            >
              <QuestionPalette
                questions={currentExamQuestions}
                currentQuestionIndex={currentQuestionIndex}
                answers={answersMap}
                onSelectQuestion={(idx) => {
                  handleDirectJump(idx);
                  setIsMobilePaletteOpen(false);
                }}
                sectionName={currentSection?.name || 'Section'}
                onCloseMobile={() => setIsMobilePaletteOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. Bottom Action Bar */}
      <ExamNavigation
        onPrevious={() => void handlePrevious()}
        onSaveAndNext={() => void handleNext()}
        onClearResponse={handleClearResponse}
        onMarkForReviewAndNext={() => void handleMarkForReviewAndNext()}
        onSubmitExam={() => setIsSubmitModalOpen(true)}
        isCurrentMarked={!!currentAnswer?.isMarkedForReview}
        hasPrevious={
          currentQuestionIndex > 0 || (currentSectionIndex > 0 && allowSectionJump)
        }
        hasNext={
          currentQuestionIndex < currentExamQuestions.length - 1 ||
          (currentSectionIndex < sections.length - 1 && allowSectionJump)
        }
      />

      {/* 5. Native Dialog Modals */}
      <SubmitConfirmModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
        onConfirmSubmit={handleConfirmSubmit}
        sections={sections}
        answers={answersMap}
        formattedTime={formattedTime}
        isSubmitting={isSubmitting}
      />

      <QuestionPaperModal
        isOpen={isQuestionPaperOpen}
        onClose={() => setIsQuestionPaperOpen(false)}
        sections={sections}
        answers={answersMap}
        onSelectQuestion={handleJumpFromQuestionPaper}
      />

      <InstructionsModal
        isOpen={isInstructionsOpen}
        onClose={() => setIsInstructionsOpen(false)}
      />

      <IntegrityWarningModal
        isLocked={isLocked}
        hasStartedFullscreen={hasStartedFullscreen}
        activeViolation={activeViolation}
        strikesCount={strikesCount}
        maxStrikes={maxStrikes}
        onEnterFullscreen={enterFullscreen}
        isSubmitting={isSubmitting}
      />

      {/* 5-Minute Absence Countdown Overlay */}
      {isAbsent && !isLocked && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1D21]/90 p-4 font-sans"
        >
          <div className="w-full max-w-md rounded-sm border border-[#A83232] bg-white p-6 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-sm border border-[#A83232]/40 bg-[#FDF0F0] font-mono text-lg font-bold text-[#A83232]">
              !
            </div>

            <h1 className="font-serif text-xl font-bold text-[#1C1D21]">
              You Have Left the Exam Window
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#575A65]">
              Return to the test window immediately. Your examination will auto-submit when the countdown reaches zero.
            </p>

            <div
              className={`my-6 font-mono text-6xl font-bold tabular-nums ${
                (exitSecondsRemaining ?? 0) <= 30
                  ? 'animate-pulse text-[#A83232]'
                  : (exitSecondsRemaining ?? 0) <= 60
                  ? 'text-[#C88A2D]'
                  : 'text-[#1C1D21]'
              }`}
            >
              {exitSecondsRemaining !== null
                ? `${Math.floor(exitSecondsRemaining / 60)}:${String(
                    exitSecondsRemaining % 60
                  ).padStart(2, '0')}`
                : '5:00'}
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE3D9]">
              <div
                className="h-full bg-[#A83232] transition-all duration-1000"
                style={{ width: `${((exitSecondsRemaining ?? 0) / 300) * 100}%` }}
              />
            </div>

            <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#575A65]">
              Click anywhere on this window to resume
            </p>
          </div>
        </div>
      )}

      <ConnectionStatus
        isOnline={isOnline}
        isSyncing={isSyncing}
        pendingSyncCount={pendingSyncCount}
      />
    </div>
  );
};

export default ExamPage;
