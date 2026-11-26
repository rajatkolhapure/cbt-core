import React, { useEffect, useRef, useState } from 'react';
import { Calculator, Delete, X } from 'lucide-react';

interface CalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SCIENTIFIC_BUTTONS: Array<{ label: string; token: string; title: string }> = [
  { label: 'sin', token: 'sin(', title: 'Sine' },
  { label: 'cos', token: 'cos(', title: 'Cosine' },
  { label: 'tan', token: 'tan(', title: 'Tangent' },
  { label: 'log', token: 'log10(', title: 'Base-10 logarithm' },
  { label: 'ln', token: 'ln(', title: 'Natural logarithm' },
  { label: '√', token: 'sqrt(', title: 'Square root' },
  { label: 'x²', token: '^2', title: 'Square' },
  { label: 'xʸ', token: '^', title: 'Power' },
  { label: 'π', token: 'pi', title: 'Pi' },
  { label: 'e', token: 'e', title: 'Euler number' },
];

const KEYPAD_ROWS: string[][] = [
  ['7', '8', '9', '/', '('],
  ['4', '5', '6', '*', ')'],
  ['1', '2', '3', '-', '%'],
  ['0', '.', 'ANS', '+', '='],
];

function evaluateExpression(raw: string, isDegrees: boolean, lastAnswer: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '0';

  const toRad = isDegrees ? `*(Math.PI/180)` : '';
  let expr = trimmed
    .replace(/\bANS\b/g, `(${lastAnswer || '0'})`)
    .replace(/\bpi\b/g, 'Math.PI')
    .replace(/\be\b/g, 'Math.E')
    .replace(/\^/g, '**')
    .replace(/\bsqrt\(/g, 'Math.sqrt(')
    .replace(/\blog10\(/g, 'Math.log10(')
    .replace(/\bln\(/g, 'Math.log(')
    .replace(/\bsin\(([^)]+)\)/g, (_, inner) => `Math.sin((${inner})${toRad})`)
    .replace(/\bcos\(([^)]+)\)/g, (_, inner) => `Math.cos((${inner})${toRad})`)
    .replace(/\btan\(([^)]+)\)/g, (_, inner) => `Math.tan((${inner})${toRad})`);

  // Allow only safe math characters and Math.* calls
  const sanitized = expr.replace(/Math\.(PI|E|sqrt|log10|log|sin|cos|tan)/g, '');
  if (/[^0-9+\-*/().%\s*]/.test(sanitized)) {
    throw new Error('Invalid expression');
  }

  // eslint-disable-next-line no-new-func
  const result = Function(`"use strict"; return (${expr});`)();
  if (typeof result !== 'number' || !Number.isFinite(result)) {
    throw new Error('Math error');
  }
  return Number(result.toPrecision(10)).toString();
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({ isOpen, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [expression, setExpression] = useState('');
  const [displayResult, setDisplayResult] = useState('0');
  const [lastAnswer, setLastAnswer] = useState('0');
  const [isDegrees, setIsDegrees] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleAppend = (token: string) => {
    setHasError(false);
    setExpression((prev) => prev + token);
  };

  const handleEvaluate = () => {
    if (!expression.trim()) return;
    try {
      const value = evaluateExpression(expression, isDegrees, lastAnswer);
      setDisplayResult(value);
      setLastAnswer(value);
      setHasError(false);
    } catch {
      setDisplayResult('Error');
      setHasError(true);
    }
  };

  const handleClear = () => {
    setExpression('');
    setDisplayResult('0');
    setHasError(false);
  };

  const handleBackspace = () => {
    setHasError(false);
    setExpression((prev) => prev.slice(0, -1));
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="calculator-dialog-title"
      onClose={onClose}
      className="m-auto w-full max-w-sm rounded-sm border border-[#1C1D21] bg-[#FBF9F5] p-0 text-[#1C1D21]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#DCD6CD] bg-[#1A2B4C] px-4 py-2.5 text-[#FBF9F5]">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#C88A2D]" aria-hidden="true" />
          <h1 id="calculator-dialog-title" className="font-mono text-xs font-bold uppercase tracking-wider">
            Scientific Calculator
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDegrees((d) => !d)}
            className="rounded-sm border border-[#FBF9F5]/25 bg-[#121F38] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#C88A2D] hover:bg-[#1A2B4C] cursor-pointer"
          >
            {isDegrees ? 'DEG' : 'RAD'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calculator"
            className="rounded-sm p-1 text-[#DCD6CD] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Display */}
      <div className="border-b border-[#DCD6CD] bg-white px-4 py-3 text-right font-mono">
        <div className="min-h-[20px] truncate text-xs text-[#575A65]">
          {expression || '0'}
        </div>
        <div
          className={`mt-1 truncate text-2xl font-bold tabular-nums ${
            hasError ? 'text-[#A83232]' : 'text-[#1C1D21]'
          }`}
        >
          {displayResult}
        </div>
      </div>

      {/* Scientific Row */}
      <div className="grid grid-cols-5 gap-1.5 border-b border-[#DCD6CD] bg-[#F4EFEA] p-3">
        {SCIENTIFIC_BUTTONS.map((btn) => (
          <button
            key={btn.label}
            type="button"
            title={btn.title}
            onClick={() => handleAppend(btn.token)}
            className="rounded-sm border border-[#DCD6CD] bg-white py-1.5 font-mono text-xs font-medium text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#EAE3D9] cursor-pointer"
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Main Keypad */}
      <div className="space-y-1.5 p-3">
        <div className="grid grid-cols-5 gap-1.5">
          <button
            type="button"
            onClick={handleClear}
            className="col-span-2 rounded-sm border border-[#A83232]/40 bg-[#FDF0F0] py-2 font-mono text-xs font-bold uppercase text-[#A83232] hover:border-[#A83232] cursor-pointer"
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="col-span-3 flex items-center justify-center gap-1.5 rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] py-2 font-mono text-xs font-medium text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#EAE3D9] cursor-pointer"
          >
            <Delete className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Backspace</span>
          </button>
        </div>

        {KEYPAD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-5 gap-1.5">
            {row.map((key) => {
              const isEquals = key === '=';
              const isOperator = ['/', '*', '-', '+', '%'].includes(key);

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => (isEquals ? handleEvaluate() : handleAppend(key))}
                  className={`rounded-sm border py-2.5 font-mono text-sm font-semibold cursor-pointer transition-colors ${
                    isEquals
                      ? 'border-[#1A2B4C] bg-[#1A2B4C] text-[#FBF9F5] hover:bg-[#121F38]'
                      : isOperator
                      ? 'border-[#DCD6CD] bg-[#F4EFEA] text-[#1A2B4C] hover:border-[#1C1D21] hover:bg-[#EAE3D9]'
                      : 'border-[#DCD6CD] bg-white text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#F4EFEA]'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </dialog>
  );
};

export default CalculatorModal;
