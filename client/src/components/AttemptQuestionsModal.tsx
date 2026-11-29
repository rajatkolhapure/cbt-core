import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Bookmark,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import api from '../api/client';
import MathRenderer from './common/MathRenderer';

type OptionItem =
  | string
  | { text?: string; latex?: string; value?: string; imageUrl?: string; diagramUrl?: string };

interface ReviewQuestion {
  questionId: string;
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'NUMERICAL' | string;
  text: string;
  options?: OptionItem[] | null;
  imageUrl?: string | null;
  correctAnswer: unknown;
  explanation?: string | null;
  marksAwarded: number;
  isAttempted: boolean;
  isCorrect: boolean;
  userAnswer?: {
    selectedOptions?: number[] | null;
    numericalAnswer?: number | string | null;
    isMarkedForReview?: boolean;
    isVisited?: boolean;
  } | null;
}

interface ReviewSection {
  sectionId: string;
  sectionName: string;
  subjectName?: string;
  questions: ReviewQuestion[];
}

interface ReviewResponse {
  attemptId: string;
  examTitle: string;
  sections: ReviewSection[];
}

type QuestionFilter = 'ALL' | 'ATTEMPTED' | 'UNATTEMPTED' | 'MARKED';

interface AttemptQuestionsModalProps {
  attemptId: string | null;
  testName?: string;
  onClose: () => void;
}

export const AttemptQuestionsModal: React.FC<AttemptQuestionsModalProps> = ({
  attemptId,
  testName,
  onClose,
}) => {
  const [reviewData, setReviewData] = useState<ReviewResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<QuestionFilter>('ALL');

  useEffect(() => {
    if (!attemptId) return;
    let cancelled = false;

    const loadReview = async () => {
      setIsLoading(true);
      setErrorMsg(null);
      setReviewData(null);
      setFilter('ALL');
      try {
        const res = await api.get(`/attempts/${attemptId}/review`);
        if (!cancelled) {
          setReviewData(res.data);
        }
      } catch (err: any) {
        if (!cancelled) {
          const msg =
            err?.response?.data?.message ||
            err?.response?.data?.error ||
            'Unable to load questions for this test.';
          setErrorMsg(msg);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadReview();
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  if (!attemptId) return null;

  const allQuestions =
    reviewData?.sections?.flatMap((sec) => sec.questions || []) || [];
  const attemptedCount = allQuestions.filter((q) => q.isAttempted).length;
  const unattemptedCount = allQuestions.filter((q) => !q.isAttempted).length;
  const markedCount = allQuestions.filter(
    (q) => q.userAnswer?.isMarkedForReview
  ).length;

  const matchesFilter = (q: ReviewQuestion) => {
    if (filter === 'ATTEMPTED') return q.isAttempted;
    if (filter === 'UNATTEMPTED') return !q.isAttempted;
    if (filter === 'MARKED') return Boolean(q.userAnswer?.isMarkedForReview);
    return true;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="attempt-questions-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A10]/85 p-3 sm:p-6 backdrop-blur-md"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#263044] bg-[#0B0F17] text-[#F3F4F6] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#263044] bg-[#151C2C] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-[#D4A373]/35 bg-[#D4A373]/10 text-[#D4A373]">
              <FileText size={17} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[.16em] text-[#D4A373]">
                Test Questions &amp; Responses
              </p>
              <h2
                id="attempt-questions-title"
                className="truncate text-base sm:text-lg font-bold text-[#F3F4F6]"
              >
                {reviewData?.examTitle || testName || 'Examination Review'}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close questions dialog"
            className="rounded-lg border border-[#263044] p-2 text-[#8791A5] hover:border-[#C85A32] hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Bar */}
        {!isLoading && !errorMsg && reviewData && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#263044] bg-[#111724] px-5 py-3 font-mono text-[10px] uppercase tracking-wider">
            <button
              onClick={() => setFilter('ALL')}
              className={`rounded-lg border px-3 py-1.5 transition cursor-pointer ${
                filter === 'ALL'
                  ? 'border-[#C85A32] bg-[#C85A32] font-bold text-white'
                  : 'border-[#263044] bg-[#151C2C] text-[#9DA6B8] hover:text-white'
              }`}
            >
              All ({allQuestions.length})
            </button>
            <button
              onClick={() => setFilter('ATTEMPTED')}
              className={`rounded-lg border px-3 py-1.5 transition cursor-pointer ${
                filter === 'ATTEMPTED'
                  ? 'border-[#10B981] bg-[#10B981]/20 font-bold text-[#10B981]'
                  : 'border-[#263044] bg-[#151C2C] text-[#9DA6B8] hover:text-white'
              }`}
            >
              Attempted ({attemptedCount})
            </button>
            <button
              onClick={() => setFilter('UNATTEMPTED')}
              className={`rounded-lg border px-3 py-1.5 transition cursor-pointer ${
                filter === 'UNATTEMPTED'
                  ? 'border-[#8791A5] bg-[#263044] font-bold text-white'
                  : 'border-[#263044] bg-[#151C2C] text-[#9DA6B8] hover:text-white'
              }`}
            >
              Unattempted ({unattemptedCount})
            </button>
            <button
              onClick={() => setFilter('MARKED')}
              className={`rounded-lg border px-3 py-1.5 transition cursor-pointer ${
                filter === 'MARKED'
                  ? 'border-[#D4A373] bg-[#D4A373]/20 font-bold text-[#D4A373]'
                  : 'border-[#263044] bg-[#151C2C] text-[#9DA6B8] hover:text-white'
              }`}
            >
              Marked / Ticked ({markedCount})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-2xl border border-[#263044] bg-[#151C2C]"
                />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="rounded-2xl border border-[#EF4444]/40 bg-[#151C2C] p-8 text-center">
              <AlertTriangle className="mx-auto mb-3 h-9 w-9 text-[#EF4444]" />
              <p className="text-sm font-semibold text-[#F3F4F6]">{errorMsg}</p>
            </div>
          ) : (
            reviewData?.sections?.map((sec) => {
              const filtered = (sec.questions || []).filter(matchesFilter);
              if (filtered.length === 0) return null;

              return (
                <div key={sec.sectionId} className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-[#263044] bg-[#111724] px-4 py-2.5">
                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#D4A373]">
                      {sec.sectionName}
                      {sec.subjectName ? ` · ${sec.subjectName}` : ''}
                    </h3>
                    <span className="font-mono text-[10px] text-[#8791A5]">
                      {filtered.length} of {sec.questions.length} Questions
                    </span>
                  </div>

                  {filtered.map((q) => {
                    const qIndex = sec.questions.findIndex(
                      (orig) => orig.questionId === q.questionId
                    );
                    const isMarked = Boolean(q.userAnswer?.isMarkedForReview);

                    return (
                      <article
                        key={q.questionId}
                        className="rounded-2xl border border-[#263044] bg-[#151C2C] p-5 space-y-4"
                      >
                        {/* Question Header & Status Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263044] pb-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#111724] border border-[#263044] px-2.5 py-1 font-mono text-xs font-bold text-[#F3F4F6]">
                              Q{qIndex >= 0 ? qIndex + 1 : ''}
                            </span>

                            {/* Attempted / Unattempted Badge */}
                            {q.isAttempted ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#38BDF8]">
                                Attempted
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#8791A5]/30 bg-[#8791A5]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#8791A5]">
                                <HelpCircle size={11} />
                                Unattempted
                              </span>
                            )}

                            {/* Correct / Incorrect Tick */}
                            {q.isAttempted && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  q.isCorrect
                                    ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]'
                                    : 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#EF4444]'
                                }`}
                              >
                                {q.isCorrect ? (
                                  <>
                                    <CheckCircle2 size={11} />
                                    Correct
                                  </>
                                ) : (
                                  <>
                                    <XCircle size={11} />
                                    Incorrect
                                  </>
                                )}
                              </span>
                            )}

                            {/* Marked / Ticked for Review */}
                            {isMarked && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A373]/40 bg-[#D4A373]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#D4A373]">
                                <Bookmark size={11} />
                                Ticked / Marked
                              </span>
                            )}
                          </div>

                          <span
                            className={`font-mono text-xs font-bold ${
                              q.marksAwarded > 0
                                ? 'text-[#10B981]'
                                : q.marksAwarded < 0
                                ? 'text-[#EF4444]'
                                : 'text-[#8791A5]'
                            }`}
                          >
                            {q.marksAwarded > 0
                              ? `+${q.marksAwarded} pts`
                              : `${q.marksAwarded} pts`}
                          </span>
                        </div>

                        {/* Question Text */}
                        <div className="text-sm leading-relaxed text-[#F3F4F6]">
                          <MathRenderer content={q.text} />
                        </div>

                        {q.imageUrl && (
                          <img
                            src={q.imageUrl}
                            alt="Question diagram"
                            className="max-h-64 rounded-xl border border-[#263044] object-contain bg-[#111724] p-2"
                          />
                        )}

                        {/* Options */}
                        {Array.isArray(q.options) && q.options.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {q.options.map((opt, optIdx) => {
                              const optionText =
                                typeof opt === 'string'
                                  ? opt
                                  : String(opt?.text ?? opt?.latex ?? opt?.value ?? '');
                              const optionImageUrl =
                                typeof opt === 'object' && opt !== null
                                  ? opt.imageUrl || opt.diagramUrl || null
                                  : null;

                              const isCorrectOpt =
                                q.type === 'SINGLE_CHOICE'
                                  ? Number(q.correctAnswer) === optIdx
                                  : Array.isArray(q.correctAnswer) &&
                                    q.correctAnswer.includes(optIdx);

                              const isSelectedOpt =
                                Array.isArray(q.userAnswer?.selectedOptions) &&
                                q.userAnswer!.selectedOptions!.includes(optIdx);

                              return (
                                <div
                                  key={optIdx}
                                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                                    isCorrectOpt
                                      ? 'border-[#10B981]/60 bg-[#10B981]/10 text-[#F3F4F6]'
                                      : isSelectedOpt
                                      ? 'border-[#EF4444]/60 bg-[#EF4444]/10 text-[#F3F4F6]'
                                      : 'border-[#263044] bg-[#111724] text-[#9DA6B8]'
                                  }`}
                                >
                                  <span className="font-mono font-bold shrink-0">
                                    ({String.fromCharCode(65 + optIdx)})
                                  </span>
                                  <div className="flex-1 min-w-0 space-y-2">
                                    {optionText && <MathRenderer content={optionText} />}
                                    {optionImageUrl && (
                                      <img
                                        src={optionImageUrl}
                                        alt={`Option ${String.fromCharCode(65 + optIdx)} diagram`}
                                        className="max-h-40 max-w-full rounded-lg border border-[#263044] object-contain bg-[#0B0F17] p-1.5"
                                        loading="lazy"
                                      />
                                    )}
                                  </div>
                                  {isCorrectOpt && (
                                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-[#10B981]">
                                      Correct
                                    </span>
                                  )}
                                  {isSelectedOpt && !isCorrectOpt && (
                                    <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-[#EF4444]">
                                      Your Answer
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Numerical Answer */}
                        {q.type === 'NUMERICAL' && (
                          <div className="flex flex-wrap gap-6 rounded-xl border border-[#263044] bg-[#111724] p-3 text-xs font-mono">
                            <div>
                              <span className="text-[#8791A5]">Your Answer: </span>
                              <span className="font-bold text-[#F3F4F6]">
                                {q.userAnswer?.numericalAnswer ?? 'Not Answered'}
                              </span>
                            </div>
                            <div>
                              <span className="text-[#8791A5]">Correct Value: </span>
                              <span className="font-bold text-[#10B981]">
                                {String(q.correctAnswer ?? '')}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Explanation */}
                        {q.explanation && (
                          <div className="rounded-xl border-l-2 border-[#38BDF8] bg-[#111724] p-3 text-xs text-[#AEB6C5]">
                            <span className="font-mono font-bold uppercase text-[#38BDF8] mr-1.5">
                              Solution:
                            </span>
                            <MathRenderer content={q.explanation} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default AttemptQuestionsModal;
