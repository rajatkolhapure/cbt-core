import React, { useEffect, useRef } from 'react';
import { FileText, X } from 'lucide-react';
import type { ExamSection, Question, Answer } from '../../types';
import MathRenderer from '../common/MathRenderer';

interface QuestionPaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  sections: ExamSection[];
  answers: Map<string, Answer | any>;
  onSelectQuestion: (sectionIdx: number, questionIdx: number) => void;
}

export const QuestionPaperModal: React.FC<QuestionPaperModalProps> = ({
  isOpen,
  onClose,
  sections,
  answers,
  onSelectQuestion,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="question-paper-title"
      onClose={onClose}
      className="m-auto flex max-h-[88dvh] w-full max-w-4xl flex-col rounded-sm border border-[#1C1D21] bg-white p-0 text-[#1C1D21] font-sans open:flex not-open:hidden"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#DCD6CD] bg-[#1A2B4C] px-5 py-3.5 text-[#FBF9F5]">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
          <h1 id="question-paper-title" className="font-serif text-base font-bold tracking-tight">
            Question Paper Overview
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close question paper"
          className="rounded-sm p-1 text-[#DCD6CD] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="exam-scroll-pane flex-1 space-y-6 overflow-y-auto bg-[#FBF9F5] p-5 text-xs">
        {sections.map((sec, secIdx) => {
          const questions = sec.questions || [];

          return (
            <section key={sec.id || secIdx} className="space-y-3">
              <div className="flex items-center justify-between rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] px-3.5 py-2">
                <h2 className="font-mono text-xs font-bold uppercase text-[#1C1D21]">
                  {sec.name} ({questions.length} Questions)
                </h2>
                <span className="font-mono text-[11px] text-[#575A65]">
                  +{sec.marksPerQuestion} / -{sec.negativeMarksPerQuestion} Marks
                </span>
              </div>

              <div className="space-y-3">
                {questions.map((qWrapper, qIdx) => {
                  const q: Question = qWrapper.question;
                  const ans = answers.get(q.id);
                  const isAnswered =
                    (ans?.selectedOptions && ans.selectedOptions.length > 0) ||
                    (ans?.numericalAnswer !== null && ans?.numericalAnswer !== undefined);

                  return (
                    <article
                      key={q.id || qIdx}
                      className="space-y-2.5 rounded-sm border border-[#DCD6CD] bg-white p-4 hover:border-[#1C1D21]"
                    >
                      <div className="flex items-center justify-between border-b border-[#DCD6CD] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] px-2 py-0.5 font-mono text-xs font-bold text-[#1C1D21]">
                            Q{qIdx + 1}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-[#575A65]">
                            {q.type.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          {isAnswered ? (
                            <span className="rounded-sm border border-[#236B47]/30 bg-[#EBF5F0] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#236B47]">
                              Answered
                            </span>
                          ) : (
                            <span className="rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-2 py-0.5 font-mono text-[10px] text-[#575A65]">
                              Not Answered
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onSelectQuestion(secIdx, qIdx);
                              onClose();
                            }}
                            className="font-mono text-xs font-semibold text-[#1A2B4C] underline hover:text-[#C88A2D] cursor-pointer"
                          >
                            Jump
                          </button>
                        </div>
                      </div>

                      <div className="text-sm leading-relaxed text-[#1C1D21]">
                        <MathRenderer content={q.text} />
                      </div>

                      {q.options && q.options.length > 0 && (
                        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => (
                            <div
                              key={optIdx}
                              className="flex items-start gap-2 rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] p-2 text-[11px] text-[#1C1D21]"
                            >
                              <span className="shrink-0 font-mono font-bold text-[#575A65]">
                                ({String.fromCharCode(65 + optIdx)})
                              </span>
                              <div className="min-w-0 flex-1">
                                <MathRenderer content={opt} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex shrink-0 justify-end border-t border-[#DCD6CD] bg-[#F4EFEA] px-5 py-3">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] px-5 py-2 font-mono text-xs font-semibold text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
        >
          Close
        </button>
      </div>
    </dialog>
  );
};

export default QuestionPaperModal;
