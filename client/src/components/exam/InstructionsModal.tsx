import React, { useEffect, useRef } from 'react';
import { BookOpen, ShieldCheck, X } from 'lucide-react';

interface InstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ isOpen, onClose }) => {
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
      aria-labelledby="instructions-dialog-title"
      onClose={onClose}
      className="m-auto flex max-h-[85dvh] w-full max-w-2xl flex-col rounded-sm border border-[#1C1D21] bg-white p-0 text-[#1C1D21] font-sans open:flex not-open:hidden"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#DCD6CD] bg-[#1A2B4C] px-5 py-3.5 text-[#FBF9F5]">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
          <h1 id="instructions-dialog-title" className="font-serif text-base font-bold tracking-tight">
            Examination Instructions
          </h1>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close instructions"
          className="rounded-sm p-1 text-[#DCD6CD] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="exam-scroll-pane flex-1 space-y-5 overflow-y-auto bg-[#FBF9F5] p-5 text-xs leading-relaxed text-[#1C1D21]">
        <section className="space-y-2">
          <h2 className="border-b border-[#DCD6CD] pb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A2B4C]">
            1. General Rules
          </h2>
          <ul className="list-inside list-disc space-y-1 text-[#575A65]">
            <li>The countdown timer at the top displays the remaining time for your session.</li>
            <li>When the timer reaches zero, your answers are <strong className="text-[#1C1D21]">automatically submitted</strong>.</li>
            <li>Selections are auto-saved as you work and synchronized with the server.</li>
          </ul>
        </section>

        <section className="space-y-2.5">
          <h2 className="border-b border-[#DCD6CD] pb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A2B4C]">
            2. Question Palette Legend
          </h2>
          <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
            <div className="flex items-center gap-2.5 rounded-sm border border-[#DCD6CD] bg-white p-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[#DCD6CD] bg-white font-mono text-[10px] font-bold text-[#575A65]">
                01
              </span>
              <span><strong>Not Visited:</strong> Question has not been opened yet.</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-sm border border-[#A83232]/30 bg-[#FDF0F0] p-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#A83232] font-mono text-[10px] font-bold text-white">
                02
              </span>
              <span><strong>Not Answered:</strong> Visited with no response saved.</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-sm border border-[#236B47]/30 bg-[#EBF5F0] p-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#236B47] font-mono text-[10px] font-bold text-white">
                03
              </span>
              <span><strong>Answered:</strong> Response saved for evaluation.</span>
            </div>

            <div className="flex items-center gap-2.5 rounded-sm border border-[#C88A2D]/40 bg-[#FEF8ED] p-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-[#C88A2D] font-mono text-[10px] font-bold text-[#1C1D21]">
                04
              </span>
              <span><strong>Marked for Review:</strong> Flagged without a response.</span>
            </div>

            <div className="col-span-1 flex items-center gap-2.5 rounded-sm border border-[#C88A2D]/50 bg-[#F4EFEA] p-2 sm:col-span-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border-2 border-[#C88A2D] bg-[#236B47] font-mono text-[10px] font-bold text-white">
                05
              </span>
              <span>
                <strong>Answered &amp; Marked for Review:</strong> Response is saved and flagged for review. <em>(Included in evaluation)</em>.
              </span>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="border-b border-[#DCD6CD] pb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A2B4C]">
            3. Keyboard Shortcuts
          </h2>
          <ul className="list-inside list-disc space-y-1 text-[#575A65]">
            <li><kbd className="rounded-sm border border-[#DCD6CD] bg-white px-1.5 py-0.5 font-mono text-[10px]">1</kbd> – <kbd className="rounded-sm border border-[#DCD6CD] bg-white px-1.5 py-0.5 font-mono text-[10px]">4</kbd> selects MCQ options A–D.</li>
            <li><kbd className="rounded-sm border border-[#DCD6CD] bg-white px-1.5 py-0.5 font-mono text-[10px]">←</kbd> / <kbd className="rounded-sm border border-[#DCD6CD] bg-white px-1.5 py-0.5 font-mono text-[10px]">→</kbd> navigates between questions.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 border-b border-[#DCD6CD] pb-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1A2B4C]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#236B47]" aria-hidden="true" />
            <span>4. Integrity &amp; Fullscreen Focus</span>
          </h2>
          <p className="text-[#575A65]">
            The test runs in strict fullscreen mode. Switching tabs, leaving the window, or opening developer tools triggers a security strike. Reaching <strong className="text-[#1C1D21]">3 strikes</strong> or remaining away for <strong className="text-[#1C1D21]">5 minutes</strong> automatically submits your paper.
          </p>
        </section>
      </div>

      {/* Footer */}
      <div className="flex shrink-0 justify-end border-t border-[#DCD6CD] bg-[#F4EFEA] px-5 py-3">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] px-5 py-2 font-mono text-xs font-semibold text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
        >
          Return to Test
        </button>
      </div>
    </dialog>
  );
};

export default InstructionsModal;
