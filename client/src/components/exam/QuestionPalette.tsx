import React, { useState } from 'react';
import { User, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { Question, Answer } from '../../types';

export type QuestionStatus =
  | 'NOT_VISITED'
  | 'NOT_ANSWERED'
  | 'ANSWERED'
  | 'MARKED_FOR_REVIEW'
  | 'ANSWERED_AND_MARKED';

type FilterMode = 'ALL' | 'ANSWERED' | 'NOT_ANSWERED' | 'MARKED' | 'NOT_VISITED';

interface QuestionPaletteProps {
  questions: Array<{ id: string; order: number; question: Question }>;
  currentQuestionIndex: number;
  answers: Map<string, Answer | any>;
  onSelectQuestion: (index: number) => void;
  sectionName: string;
  onCloseMobile?: () => void;
}

export const QuestionPalette: React.FC<QuestionPaletteProps> = ({
  questions,
  currentQuestionIndex,
  answers,
  onSelectQuestion,
  sectionName,
  onCloseMobile,
}) => {
  const { user } = useAuth();
  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');

  const getStatus = (questionId: string, index: number): QuestionStatus => {
    const ans = answers.get(questionId);

    const isVisited = ans?.isVisited || index === currentQuestionIndex;
    const hasResponse =
      (ans?.selectedOptions && ans.selectedOptions.length > 0) ||
      (ans?.numericalAnswer !== null && ans?.numericalAnswer !== undefined);
    const isMarked = !!ans?.isMarkedForReview;

    if (hasResponse && isMarked) return 'ANSWERED_AND_MARKED';
    if (isMarked) return 'MARKED_FOR_REVIEW';
    if (hasResponse) return 'ANSWERED';
    if (isVisited) return 'NOT_ANSWERED';
    return 'NOT_VISITED';
  };

  const summaryCounts = questions.reduce(
    (acc, q, idx) => {
      const status = getStatus(q.question.id, idx);
      acc[status] = (acc[status] || 0) + 1;
      return acc;
    },
    {
      ANSWERED: 0,
      NOT_ANSWERED: 0,
      NOT_VISITED: 0,
      MARKED_FOR_REVIEW: 0,
      ANSWERED_AND_MARKED: 0,
    } as Record<QuestionStatus, number>
  );

  const totalAttempted = summaryCounts.ANSWERED + summaryCounts.ANSWERED_AND_MARKED;
  const progressPct = questions.length > 0 ? Math.round((totalAttempted / questions.length) * 100) : 0;

  const matchesFilter = (status: QuestionStatus): boolean => {
    if (filterMode === 'ALL') return true;
    if (filterMode === 'ANSWERED') return status === 'ANSWERED' || status === 'ANSWERED_AND_MARKED';
    if (filterMode === 'NOT_ANSWERED') return status === 'NOT_ANSWERED';
    if (filterMode === 'MARKED') return status === 'MARKED_FOR_REVIEW' || status === 'ANSWERED_AND_MARKED';
    if (filterMode === 'NOT_VISITED') return status === 'NOT_VISITED';
    return true;
  };

  const handleItemClick = (idx: number) => {
    onSelectQuestion(idx);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const filterButtons: Array<{ id: FilterMode; label: string; count: number }> = [
    { id: 'ALL', label: 'All', count: questions.length },
    { id: 'ANSWERED', label: 'Answered', count: totalAttempted },
    { id: 'NOT_ANSWERED', label: 'Unanswered', count: summaryCounts.NOT_ANSWERED },
    {
      id: 'MARKED',
      label: 'Marked',
      count: summaryCounts.MARKED_FOR_REVIEW + summaryCounts.ANSWERED_AND_MARKED,
    },
    { id: 'NOT_VISITED', label: 'Unvisited', count: summaryCounts.NOT_VISITED },
  ];

  return (
    <aside
      aria-label="Question palette and candidate status"
      className="exam-scroll-pane flex h-full w-full shrink-0 flex-col overflow-y-auto border-l border-[#DCD6CD] bg-[#FBF9F5] font-sans select-none lg:w-84"
    >
      {/* Candidate Info Bar */}
      <div className="flex items-center justify-between gap-3 border-b border-[#DCD6CD] bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] text-[#1A2B4C]">
            <User className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#1C1D21]">
              {user?.name || 'Candidate'}
            </p>
            <p className="truncate font-mono text-[10px] text-[#575A65]">
              {user?.email || 'Active Session'}
            </p>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close question palette"
            className="rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] p-1.5 text-[#1C1D21] hover:border-[#1C1D21] lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Section Progress & Status Legend */}
      <div className="space-y-3 border-b border-[#DCD6CD] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1C1D21]">
            {sectionName}
          </span>
          <span className="shrink-0 font-mono text-[11px] text-[#575A65] tabular-nums">
            {totalAttempted}/{questions.length} ({progressPct}%)
          </span>
        </div>

        {/* Thin Section Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-sm bg-[#EAE3D9]">
          <div
            className="h-full bg-[#236B47] transition-all duration-150"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* 5-Status Summary Legend */}
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          <div className="flex items-center gap-2 rounded-sm border border-[#236B47]/30 bg-[#EBF5F0] px-2 py-1">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#236B47] text-[10px] font-bold text-white tabular-nums">
              {summaryCounts.ANSWERED}
            </span>
            <span className="truncate text-[#236B47]">Answered</span>
          </div>

          <div className="flex items-center gap-2 rounded-sm border border-[#A83232]/30 bg-[#FDF0F0] px-2 py-1">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#A83232] text-[10px] font-bold text-white tabular-nums">
              {summaryCounts.NOT_ANSWERED}
            </span>
            <span className="truncate text-[#A83232]">Unanswered</span>
          </div>

          <div className="flex items-center gap-2 rounded-sm border border-[#C88A2D]/40 bg-[#FEF8ED] px-2 py-1">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#C88A2D] text-[10px] font-bold text-[#1C1D21] tabular-nums">
              {summaryCounts.MARKED_FOR_REVIEW}
            </span>
            <span className="truncate text-[#92621A]">Marked</span>
          </div>

          <div className="flex items-center gap-2 rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-2 py-1">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-[#DCD6CD] bg-white text-[10px] font-bold text-[#575A65] tabular-nums">
              {summaryCounts.NOT_VISITED}
            </span>
            <span className="truncate text-[#575A65]">Unvisited</span>
          </div>

          <div className="col-span-2 flex items-center gap-2 rounded-sm border border-[#C88A2D]/50 bg-[#F4EFEA] px-2 py-1">
            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border border-[#C88A2D] bg-[#236B47] text-[10px] font-bold text-white tabular-nums">
              {summaryCounts.ANSWERED_AND_MARKED}
            </span>
            <span className="truncate text-[#1C1D21]">Answered &amp; Marked</span>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1 border-b border-[#DCD6CD] bg-[#F4EFEA] px-4 py-2.5">
        {filterButtons.map((btn) => {
          const isActive = filterMode === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilterMode(btn.id)}
              aria-pressed={isActive}
              className={`rounded-sm border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#1A2B4C] bg-[#1A2B4C] text-[#FBF9F5]'
                  : 'border-[#DCD6CD] bg-white text-[#575A65] hover:border-[#1C1D21] hover:text-[#1C1D21]'
              }`}
            >
              {btn.label} ({btn.count})
            </button>
          );
        })}
      </div>

      {/* Palette Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5">
          {questions.map((q, idx) => {
            const status = getStatus(q.question.id, idx);
            if (!matchesFilter(status)) return null;

            const isCurrent = idx === currentQuestionIndex;

            let colorClasses =
              'border-[#DCD6CD] bg-white text-[#575A65] hover:border-[#1C1D21] hover:text-[#1C1D21]';

            if (status === 'ANSWERED') {
              colorClasses = 'border-[#236B47] bg-[#236B47] text-white font-semibold';
            } else if (status === 'ANSWERED_AND_MARKED') {
              colorClasses =
                'border-2 border-[#C88A2D] bg-[#236B47] text-white font-semibold';
            } else if (status === 'MARKED_FOR_REVIEW') {
              colorClasses = 'border-[#C88A2D] bg-[#C88A2D] text-[#1C1D21] font-semibold';
            } else if (status === 'NOT_ANSWERED') {
              colorClasses = 'border-[#A83232] bg-[#A83232] text-white font-semibold';
            }

            return (
              <button
                key={q.id || idx}
                type="button"
                onClick={() => handleItemClick(idx)}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`Question ${idx + 1}, ${status.replace(/_/g, ' ').toLowerCase()}`}
                className={`relative flex h-9 items-center justify-center rounded-sm border font-mono text-xs tabular-nums transition-colors cursor-pointer ${colorClasses} ${
                  isCurrent ? 'ring-2 ring-[#1A2B4C] ring-offset-1 ring-offset-[#FBF9F5]' : ''
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};

export default QuestionPalette;
