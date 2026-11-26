import React from 'react';
import { Calculator, Clock, FileText, HelpCircle, LayoutGrid } from 'lucide-react';

interface ExamHeaderProps {
  examTitle: string;
  formattedTime: string;
  isLowTime: boolean;
  isCriticalTime: boolean;
  currentSectionName?: string;
  strikesCount?: number;
  maxStrikes?: number;
  fontSize: 'small' | 'normal' | 'large';
  onChangeFontSize: (size: 'small' | 'normal' | 'large') => void;
  onOpenCalculator: () => void;
  onOpenQuestionPaper: () => void;
  onOpenInstructions: () => void;
  onToggleMobilePalette?: () => void;
}

export const ExamHeader: React.FC<ExamHeaderProps> = ({
  examTitle,
  formattedTime,
  isLowTime,
  isCriticalTime,
  fontSize,
  onChangeFontSize,
  onOpenCalculator,
  onOpenQuestionPaper,
  onOpenInstructions,
  onToggleMobilePalette,
}) => {
  return (
    <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCD6CD] bg-[#1A2B4C] px-4 py-2.5 text-[#FBF9F5] select-none sm:px-6">
      {/* Left: Exam Title */}
      <div className="flex min-w-0 items-center gap-3">
        <span className="shrink-0 rounded-sm border border-[#C88A2D]/60 bg-[#121F38] px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider text-[#C88A2D]">
          CBT
        </span>
        <h1 className="truncate font-serif text-sm font-semibold tracking-tight text-[#FBF9F5] sm:text-base">
          {examTitle || 'Standardized Examination'}
        </h1>
      </div>

      {/* Center: Authoritative Countdown Timer */}
      <div
        className={`flex shrink-0 items-center gap-2 rounded-sm border px-3 py-1 font-mono tabular-nums ${
          isCriticalTime
            ? 'border-[#A83232] bg-[#3B1518] text-[#FDF0F0]'
            : isLowTime
            ? 'border-[#C88A2D] bg-[#2C2214] text-[#FBF3E4]'
            : 'border-[#FBF9F5]/20 bg-[#121F38] text-[#FBF9F5]'
        }`}
        aria-live="off"
        aria-label={`Remaining time ${formattedTime}`}
      >
        <Clock
          className={`h-3.5 w-3.5 ${
            isCriticalTime
              ? 'animate-pulse text-[#F87171]'
              : isLowTime
              ? 'text-[#C88A2D]'
              : 'text-[#DCD6CD]'
          }`}
          aria-hidden="true"
        />
        <span className="text-sm font-bold tracking-wider sm:text-base">{formattedTime}</span>
      </div>

      {/* Right: Utility Tools */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {onToggleMobilePalette && (
          <button
            type="button"
            onClick={onToggleMobilePalette}
            className="inline-flex items-center gap-1.5 rounded-sm border border-[#FBF9F5]/20 bg-[#121F38] px-2.5 py-1.5 font-mono text-xs text-[#FBF9F5] hover:border-[#C88A2D] lg:hidden cursor-pointer"
          >
            <LayoutGrid className="h-3.5 w-3.5 text-[#C88A2D]" aria-hidden="true" />
            <span>Palette</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCalculator}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#FBF9F5]/20 bg-[#121F38] px-2.5 py-1.5 font-mono text-xs text-[#FBF9F5] hover:border-[#C88A2D] cursor-pointer"
          aria-label="Open scientific calculator"
        >
          <Calculator className="h-3.5 w-3.5 text-[#C88A2D]" aria-hidden="true" />
          <span className="hidden md:inline">Calculator</span>
        </button>

        <button
          type="button"
          onClick={onOpenQuestionPaper}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#FBF9F5]/20 bg-[#121F38] px-2.5 py-1.5 font-mono text-xs text-[#FBF9F5] hover:border-[#C88A2D] cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5 text-[#DCD6CD]" aria-hidden="true" />
          <span className="hidden sm:inline">Paper</span>
        </button>

        <button
          type="button"
          onClick={onOpenInstructions}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#FBF9F5]/20 bg-[#121F38] px-2.5 py-1.5 font-mono text-xs text-[#FBF9F5] hover:border-[#C88A2D] cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5 text-[#DCD6CD]" aria-hidden="true" />
          <span className="hidden sm:inline">Rules</span>
        </button>

        {/* Font Size Switcher */}
        <div
          className="hidden items-center overflow-hidden rounded-sm border border-[#FBF9F5]/20 bg-[#121F38] md:flex"
          role="group"
          aria-label="Question font size"
        >
          {(['small', 'normal', 'large'] as const).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onChangeFontSize(sz)}
              aria-pressed={fontSize === sz}
              className={`px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                fontSize === sz
                  ? 'bg-[#C88A2D] text-[#1C1D21]'
                  : 'text-[#DCD6CD] hover:bg-[#1A2B4C] hover:text-white'
              }`}
            >
              {sz === 'small' ? 'A-' : sz === 'normal' ? 'A' : 'A+'}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};

export default ExamHeader;
