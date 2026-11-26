import React from 'react';
import { Delete } from 'lucide-react';

interface NumericalInputProps {
  value?: number | null;
  onChange: (val: number | null) => void;
}

export const NumericalInput: React.FC<NumericalInputProps> = ({ value, onChange }) => {
  const displayValue = value !== undefined && value !== null ? String(value) : '';

  const handleKeyPress = (char: string) => {
    if (char === 'CLEAR') {
      onChange(null);
      return;
    }
    if (char === 'BACKSPACE') {
      if (displayValue.length <= 1) {
        onChange(null);
      } else {
        const next = displayValue.slice(0, -1);
        const parsed = Number(next);
        onChange(Number.isNaN(parsed) ? null : parsed);
      }
      return;
    }
    if (char === '.' && displayValue.includes('.')) {
      return;
    }
    if (char === '-' && displayValue.length > 0) {
      return;
    }

    const nextStr = displayValue + char;
    if (nextStr === '-' || nextStr === '.') {
      return;
    }
    const num = Number(nextStr);
    if (!Number.isNaN(num)) {
      onChange(num);
    }
  };

  const keypadKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '-'];

  return (
    <div className="max-w-sm space-y-4 pt-2 font-sans">
      <label
        htmlFor="numerical-answer-input"
        className="block font-mono text-[11px] font-medium uppercase tracking-wider text-[#575A65]"
      >
        Numerical Response
      </label>

      <div className="flex items-center gap-2">
        <input
          id="numerical-answer-input"
          type="number"
          step="any"
          value={displayValue}
          onChange={(e) => {
            const val = e.target.value;
            onChange(val === '' ? null : Number(val));
          }}
          placeholder="0.00"
          className="w-full rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] px-3.5 py-2 font-mono text-lg font-bold text-[#1C1D21] focus:border-[#1A2B4C] focus:bg-white focus:outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(null)}
          className="shrink-0 rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] px-3.5 py-2.5 font-mono text-xs font-medium uppercase text-[#575A65] hover:border-[#1C1D21] hover:text-[#1C1D21] cursor-pointer"
        >
          Clear
        </button>
      </div>

      {/* On-screen Keypad */}
      <div className="space-y-2 rounded-sm border border-[#DCD6CD] bg-[#F4EFEA] p-3 select-none">
        <div className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#575A65]">
          On-Screen Keypad
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {keypadKeys.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKeyPress(key)}
              className="rounded-sm border border-[#DCD6CD] bg-white py-2.5 font-mono text-sm font-semibold text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#EAE3D9] cursor-pointer"
            >
              {key}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleKeyPress('BACKSPACE')}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-sm border border-[#DCD6CD] bg-[#FBF9F5] py-2.5 font-mono text-xs font-medium text-[#1C1D21] hover:border-[#1C1D21] hover:bg-[#EAE3D9] cursor-pointer"
          >
            <Delete className="h-3.5 w-3.5 text-[#575A65]" aria-hidden="true" />
            <span>Backspace</span>
          </button>
          <button
            type="button"
            onClick={() => handleKeyPress('CLEAR')}
            className="rounded-sm border border-[#A83232]/30 bg-[#FDF0F0] py-2.5 font-mono text-xs font-semibold text-[#A83232] hover:border-[#A83232] cursor-pointer"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  );
};

export default NumericalInput;
