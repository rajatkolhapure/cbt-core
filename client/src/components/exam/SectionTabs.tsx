import React from 'react';
import type { ExamSection } from '../../types';

interface SectionTabsProps {
  sections: ExamSection[];
  currentSectionIndex: number;
  onSelectSection: (index: number) => void;
  allowSectionJump?: boolean;
}

export const SectionTabs: React.FC<SectionTabsProps> = ({
  sections,
  currentSectionIndex,
  onSelectSection,
  allowSectionJump = true,
}) => {
  return (
    <nav
      aria-label="Exam sections"
      className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#DCD6CD] bg-[#F4EFEA] px-4 py-2 select-none sm:px-6"
    >
      <span className="mr-1 hidden shrink-0 font-mono text-[11px] font-medium uppercase tracking-wider text-[#575A65] sm:inline">
        Sections
      </span>
      {sections.map((section, idx) => {
        const isActive = idx === currentSectionIndex;
        const qCount = section.questionCount || section.questions?.length || 0;
        const isDisabled = !allowSectionJump && !isActive;

        return (
          <button
            key={section.id || idx}
            type="button"
            onClick={() => {
              if (!isDisabled) {
                onSelectSection(idx);
              }
            }}
            disabled={isDisabled}
            aria-current={isActive ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
              isActive
                ? 'border-[#1A2B4C] bg-[#1A2B4C] font-semibold text-[#FBF9F5]'
                : 'border-[#DCD6CD] bg-white font-medium text-[#575A65] hover:border-[#1C1D21] hover:text-[#1C1D21]'
            }`}
          >
            <span>{section.name}</span>
            <span
              className={`rounded-sm px-1.5 py-0.5 text-[10px] tabular-nums ${
                isActive ? 'bg-[#C88A2D] font-bold text-[#1C1D21]' : 'bg-[#F4EFEA] text-[#575A65]'
              }`}
            >
              {qCount}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

export default SectionTabs;
