import React from 'react';
import { Bookmark, ChevronLeft, ChevronRight, RotateCcw, Send } from 'lucide-react';

interface ExamNavigationProps {
  onPrevious: () => void;
  onSaveAndNext: () => void;
  onClearResponse: () => void;
  onMarkForReviewAndNext: () => void;
  onSubmitExam: () => void;
  isCurrentMarked?: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
}

export const ExamNavigation: React.FC<ExamNavigationProps> = ({
  onPrevious,
  onSaveAndNext,
  onClearResponse,
  onMarkForReviewAndNext,
  onSubmitExam,
  isCurrentMarked = false,
  hasPrevious,
  hasNext,
}) => {
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#DCD6CD] bg-white px-4 py-2.5 font-sans select-none sm:flex-nowrap sm:px-6">
      {/* Left: Review & Clear */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMarkForReviewAndNext}
          className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-xs font-medium transition-colors cursor-pointer ${
            isCurrentMarked
              ? 'border-[#C88A2D] bg-[#C88A2D] text-[#1C1D21]'
              : 'border-[#C88A2D]/60 bg-[#FEF8ED] text-[#92621A] hover:border-[#C88A2D]'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Mark for Review &amp; Next</span>
          <span className="sm:hidden">Review</span>
        </button>

        <button
          type="button"
          onClick={onClearResponse}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-3 py-1.5 font-mono text-xs font-medium text-[#575A65] hover:border-[#1C1D21] hover:text-[#1C1D21] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
      </div>

      {/* Right: Previous, Save & Next, Submit */}
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={!hasPrevious}
          className="inline-flex items-center gap-1 rounded-sm border border-[#DCD6CD] bg-white px-3 py-1.5 font-mono text-xs font-medium text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#F4EFEA] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </button>

        <button
          type="button"
          onClick={onSaveAndNext}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] px-4 py-1.5 font-mono text-xs font-semibold text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
        >
          <span>{hasNext ? 'Save & Next' : 'Save Response'}</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#C88A2D]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onSubmitExam}
          className="ml-1 inline-flex items-center gap-1.5 rounded-sm border border-[#C88A2D] bg-[#C88A2D] px-3.5 py-1.5 font-mono text-xs font-bold text-[#1C1D21] hover:bg-[#B37923] cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Submit</span>
        </button>
      </div>
    </footer>
  );
};

export default ExamNavigation;
