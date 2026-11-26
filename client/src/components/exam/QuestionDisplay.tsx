import React from 'react';
import { Timer } from 'lucide-react';
import type { Question } from '../../types';
import MathRenderer from '../common/MathRenderer';

interface QuestionDisplayProps {
  question: Question;
  questionNumber: number;
  totalQuestionsInSection: number;
  marks: number;
  negativeMarks: number;
  timeSpentSeconds?: number;
  fontSize?: 'small' | 'normal' | 'large';
}

function formatQuestionTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const QuestionDisplay: React.FC<QuestionDisplayProps> = ({
  question,
  questionNumber,
  totalQuestionsInSection,
  marks,
  negativeMarks,
  timeSpentSeconds = 0,
  fontSize = 'normal',
}) => {
  const fontSizeClass =
    fontSize === 'small' ? 'text-sm sm:text-base' : fontSize === 'large' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg';

  const typeLabel =
    question.type === 'SINGLE_CHOICE'
      ? 'Single Choice'
      : question.type === 'MULTIPLE_CHOICE'
      ? 'Multiple Choice'
      : 'Numerical';

  return (
    <div className="space-y-6 font-sans select-none">
      {/* Question Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD6CD] pb-4">
        <div className="flex items-baseline gap-2">
          <h2 className="font-serif text-xl font-bold tracking-tight text-[#1C1D21]">
            Question {questionNumber}
          </h2>
          <span className="font-mono text-xs text-[#575A65]">
            of {totalQuestionsInSection}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span
            className="inline-flex items-center gap-1 rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] px-2 py-0.5 text-[#575A65] tabular-nums"
            title="Time spent on this question"
          >
            <Timer className="h-3 w-3" aria-hidden="true" />
            <span>{formatQuestionTime(timeSpentSeconds)}</span>
          </span>

          <span className="rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-2.5 py-0.5 text-[11px] font-medium uppercase text-[#1C1D21]">
            {typeLabel}
          </span>

          <span className="rounded-sm border border-[#236B47]/30 bg-[#EBF5F0] px-2 py-0.5 font-semibold text-[#236B47] tabular-nums">
            +{marks}
          </span>

          {negativeMarks > 0 && (
            <span className="rounded-sm border border-[#A83232]/30 bg-[#FDF0F0] px-2 py-0.5 font-semibold text-[#A83232] tabular-nums">
              -{negativeMarks}
            </span>
          )}
        </div>
      </div>

      {/* Main Question Body */}
      <div className={`${fontSizeClass} leading-relaxed text-[#1C1D21]`}>
        <MathRenderer content={question.text} />
      </div>

      {/* Question Diagram / Image */}
      {question.imageUrl && (
        <figure className="my-4 max-w-xl rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] p-3">
          <img
            src={question.imageUrl}
            alt="Question diagram"
            className="mx-auto block max-h-80 object-contain"
          />
        </figure>
      )}
    </div>
  );
};

export default QuestionDisplay;
