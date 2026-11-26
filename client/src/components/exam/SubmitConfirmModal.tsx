import React, { useEffect, useRef } from 'react';
import type { ExamSection, Answer } from '../../types';
import { AlertCircle, CheckCircle2, Clock, Send, X } from 'lucide-react';

interface SubmitConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSubmit: () => void;
  sections: ExamSection[];
  answers: Map<string, Answer | any>;
  formattedTime: string;
  isSubmitting?: boolean;
}

export const SubmitConfirmModal: React.FC<SubmitConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirmSubmit,
  sections,
  answers,
  formattedTime,
  isSubmitting = false,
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

  const sectionSummaries = sections.map((sec) => {
    let answered = 0;
    let notAnswered = 0;
    let marked = 0;
    let answeredMarked = 0;
    let notVisited = 0;

    const qList = sec.questions || [];

    for (const qItem of qList) {
      const qId = qItem.question.id;
      const ans = answers.get(qId);

      const isVisited = !!ans?.isVisited;
      const hasResponse =
        (ans?.selectedOptions && ans.selectedOptions.length > 0) ||
        (ans?.numericalAnswer !== null && ans?.numericalAnswer !== undefined);
      const isMarked = !!ans?.isMarkedForReview;

      if (hasResponse && isMarked) answeredMarked++;
      else if (isMarked) marked++;
      else if (hasResponse) answered++;
      else if (isVisited) notAnswered++;
      else notVisited++;
    }

    return {
      name: sec.name,
      total: qList.length,
      answered,
      notAnswered,
      marked,
      answeredMarked,
      notVisited,
    };
  });

  const totals = sectionSummaries.reduce(
    (acc, sec) => ({
      total: acc.total + sec.total,
      answered: acc.answered + sec.answered,
      notAnswered: acc.notAnswered + sec.notAnswered,
      marked: acc.marked + sec.marked,
      answeredMarked: acc.answeredMarked + sec.answeredMarked,
      notVisited: acc.notVisited + sec.notVisited,
    }),
    { total: 0, answered: 0, notAnswered: 0, marked: 0, answeredMarked: 0, notVisited: 0 }
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="submit-dialog-title"
      onClose={onClose}
      onCancel={(e) => {
        if (isSubmitting) e.preventDefault();
      }}
      className="m-auto w-full max-w-2xl rounded-sm border border-[#1C1D21] bg-white p-0 text-[#1C1D21] font-sans"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#DCD6CD] bg-[#1A2B4C] px-5 py-3.5 text-[#FBF9F5]">
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
          <h1 id="submit-dialog-title" className="font-serif text-base font-bold tracking-tight">
            Submit Examination Paper
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Close submission confirmation"
          className="rounded-sm p-1 text-[#DCD6CD] hover:text-white disabled:opacity-40 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Content */}
      <div className="space-y-4 p-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#575A65]" aria-hidden="true" />
            <span className="text-[#575A65]">Remaining Time:</span>
            <span className="font-mono text-sm font-bold text-[#1C1D21] tabular-nums">
              {formattedTime}
            </span>
          </div>
          <div className="font-mono text-[#575A65]">
            Total Questions: <span className="font-bold text-[#1C1D21]">{totals.total}</span>
          </div>
        </div>

        {/* Summary Table */}
        <div className="overflow-x-auto rounded-sm border border-[#DCD6CD]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DCD6CD] bg-[#F4EFEA] font-mono text-[11px] uppercase text-[#575A65]">
                <th scope="col" className="px-3 py-2.5">Section</th>
                <th scope="col" className="px-3 py-2.5 text-center">Total</th>
                <th scope="col" className="px-3 py-2.5 text-center text-[#236B47]">Answered</th>
                <th scope="col" className="px-3 py-2.5 text-center text-[#A83232]">Unanswered</th>
                <th scope="col" className="px-3 py-2.5 text-center text-[#92621A]">Marked</th>
                <th scope="col" className="px-3 py-2.5 text-center">Unvisited</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCD6CD] font-mono tabular-nums">
              {sectionSummaries.map((sec, idx) => (
                <tr key={idx} className="hover:bg-[#FBF9F5]">
                  <td className="px-3 py-2 font-sans font-medium text-[#1C1D21]">{sec.name}</td>
                  <td className="px-3 py-2 text-center">{sec.total}</td>
                  <td className="px-3 py-2 text-center font-semibold text-[#236B47]">
                    {sec.answered + sec.answeredMarked}
                  </td>
                  <td className="px-3 py-2 text-center font-semibold text-[#A83232]">
                    {sec.notAnswered}
                  </td>
                  <td className="px-3 py-2 text-center font-semibold text-[#92621A]">
                    {sec.marked}
                  </td>
                  <td className="px-3 py-2 text-center text-[#575A65]">{sec.notVisited}</td>
                </tr>
              ))}
              <tr className="border-t border-[#1C1D21]/30 bg-[#F4EFEA] font-bold">
                <td className="px-3 py-2 font-sans text-[#1C1D21]">Total</td>
                <td className="px-3 py-2 text-center">{totals.total}</td>
                <td className="px-3 py-2 text-center text-[#236B47]">
                  {totals.answered + totals.answeredMarked}
                </td>
                <td className="px-3 py-2 text-center text-[#A83232]">{totals.notAnswered}</td>
                <td className="px-3 py-2 text-center text-[#92621A]">{totals.marked}</td>
                <td className="px-3 py-2 text-center text-[#575A65]">{totals.notVisited}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex items-start gap-2.5 rounded-sm border border-[#C88A2D]/50 bg-[#FEF8ED] p-3 text-[#1C1D21]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C88A2D]" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">Confirm final submission?</p>
            <p className="text-[11px] text-[#575A65]">
              Once submitted, your responses are locked and scored immediately. No further edits will be allowed.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] px-4 py-2 font-mono text-xs font-medium text-[#1C1D21] hover:border-[#1C1D21] disabled:opacity-40 cursor-pointer"
          >
            Resume Test
          </button>
          <button
            type="button"
            onClick={onConfirmSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] px-5 py-2 font-mono text-xs font-semibold text-[#FBF9F5] hover:bg-[#121F38] disabled:opacity-40 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#FBF9F5] border-t-transparent" />
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
                <span>Confirm &amp; Submit</span>
              </>
            )}
          </button>
        </div>
      </div>
    </dialog>
  );
};

export default SubmitConfirmModal;
