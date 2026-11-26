import React, { useEffect, useRef } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Info,
  Lock,
  Maximize2,
  ShieldCheck,
} from 'lucide-react';
import type { IntegrityViolation } from '../../hooks/useExamIntegrity';

interface IntegrityWarningModalProps {
  isLocked: boolean;
  hasStartedFullscreen: boolean;
  activeViolation: IntegrityViolation | null;
  strikesCount: number;
  maxStrikes: number;
  onEnterFullscreen: () => void;
  isSubmitting?: boolean;
}

export const IntegrityWarningModal: React.FC<IntegrityWarningModalProps> = ({
  isLocked,
  hasStartedFullscreen,
  activeViolation,
  strikesCount,
  maxStrikes,
  onEnterFullscreen,
  isSubmitting = false,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isLocked && !dialog.open) {
      dialog.showModal();
    } else if (!isLocked && dialog.open) {
      dialog.close();
    }
  }, [isLocked]);

  const isTerminated = strikesCount >= maxStrikes;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="integrity-dialog-title"
      onCancel={(e) => {
        // Prevent Esc from bypassing the fullscreen / integrity lock
        e.preventDefault();
      }}
      className="m-auto w-full max-w-lg rounded-sm border border-[#1C1D21] bg-white p-0 text-[#1C1D21] font-sans"
    >
      {!hasStartedFullscreen ? (
        <>
          <div className="border-b border-[#DCD6CD] bg-[#1A2B4C] px-6 py-5 text-center text-[#FBF9F5]">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-sm border border-[#C88A2D]/60 bg-[#121F38]">
              <ShieldCheck className="h-6 w-6 text-[#C88A2D]" aria-hidden="true" />
            </div>
            <h1 id="integrity-dialog-title" className="font-serif text-lg font-bold tracking-tight">
              Standardized Examination Console
            </h1>
            <p className="mt-1 text-xs text-[#DCD6CD]">
              Enter fullscreen focus mode to begin your test session
            </p>
          </div>

          <div className="space-y-4 bg-[#FBF9F5] p-6 text-xs text-[#1C1D21]">
            <div className="space-y-2 rounded-sm border border-[#DCD6CD] bg-white p-4">
              <p className="flex items-center gap-1.5 font-semibold text-[#1A2B4C]">
                <Lock className="h-3.5 w-3.5 text-[#C88A2D]" aria-hidden="true" />
                <span>Session Guidelines</span>
              </p>
              <ul className="list-inside list-disc space-y-1.5 text-[11px] text-[#575A65]">
                <li>The examination runs in strict fullscreen focus mode.</li>
                <li>Stay on the test canvas until you submit your paper.</li>
                <li>Clipboard shortcuts and right-click context menus are disabled.</li>
                <li>Leaving the window starts a 5-minute countdown before auto-submission.</li>
              </ul>
            </div>

            <button
              type="button"
              autoFocus
              onClick={onEnterFullscreen}
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] py-3 font-mono text-xs font-semibold uppercase text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
            >
              <Maximize2 className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
              <span>Enter Fullscreen &amp; Begin Test</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="border-b border-[#DCD6CD] bg-[#1A2B4C] px-6 py-5 text-center text-[#FBF9F5]">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-sm border border-[#C88A2D]/60 bg-[#121F38]">
              <Info className="h-6 w-6 text-[#C88A2D]" aria-hidden="true" />
            </div>
            <h1 id="integrity-dialog-title" className="font-serif text-lg font-bold tracking-tight">
              {isTerminated ? 'Examination Session Concluded' : 'Session Focus Notice'}
            </h1>
            <span className="mt-2 inline-block rounded-sm border border-[#C88A2D]/50 bg-[#121F38] px-3 py-0.5 font-mono text-[11px] text-[#C88A2D]">
              Strike {strikesCount} of {maxStrikes}
            </span>
          </div>

          <div className="space-y-4 bg-[#FBF9F5] p-6 text-xs">
            <div className="space-y-1.5 rounded-sm border border-[#C88A2D]/50 bg-[#FEF8ED] p-3.5 text-[#1C1D21]">
              <p className="flex items-center gap-1.5 font-semibold">
                <Info className="h-4 w-4 shrink-0 text-[#C88A2D]" aria-hidden="true" />
                <span>System Notice</span>
              </p>
              <p className="text-[11px] leading-relaxed text-[#575A65]">
                {activeViolation?.message ||
                  'The examination window lost focus. Please return to fullscreen mode to continue.'}
              </p>
            </div>

            {isTerminated ? (
              <div className="space-y-1.5 rounded-sm border border-[#DCD6CD] bg-white p-4">
                <p className="flex items-center gap-1.5 font-semibold text-[#1C1D21]">
                  <CheckCircle2 className="h-4 w-4 text-[#236B47]" aria-hidden="true" />
                  <span>Auto-submission in progress</span>
                </p>
                <p className="text-[11px] text-[#575A65]">
                  Your recorded responses have been dispatched to the evaluation engine.
                </p>
                {isSubmitting && (
                  <div className="mt-2 flex items-center gap-2 font-mono text-xs font-semibold text-[#1A2B4C]">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#1A2B4C] border-t-transparent" />
                    <span>Submitting responses...</span>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                autoFocus
                onClick={onEnterFullscreen}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#1A2B4C] bg-[#1A2B4C] py-3 font-mono text-xs font-semibold uppercase text-[#FBF9F5] hover:bg-[#121F38] cursor-pointer"
              >
                <Maximize2 className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
                <span>Return to Fullscreen &amp; Resume</span>
                <ArrowRight className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}
    </dialog>
  );
};

export default IntegrityWarningModal;
