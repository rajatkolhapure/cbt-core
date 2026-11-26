import React from 'react';
import MathRenderer from '../common/MathRenderer';

interface OptionListProps {
  options: string[];
  type: 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';
  selectedOptions?: number[] | null;
  onSelectOption: (optionIndex: number) => void;
  fontSize?: 'small' | 'normal' | 'large';
}

export const OptionList: React.FC<OptionListProps> = ({
  options,
  type,
  selectedOptions = [],
  onSelectOption,
  fontSize = 'normal',
}) => {
  const currentSelected = selectedOptions || [];
  const fontSizeClass =
    fontSize === 'small' ? 'text-sm' : fontSize === 'large' ? 'text-lg' : 'text-base';

  return (
    <fieldset className="w-full max-w-full space-y-3 pt-2 font-sans select-none">
      <legend className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#575A65]">
        {type === 'SINGLE_CHOICE'
          ? 'Select one option'
          : 'Select all applicable options'}
      </legend>

      <div
        className="grid w-full max-w-full grid-cols-1 gap-2.5"
        role={type === 'SINGLE_CHOICE' ? 'radiogroup' : 'group'}
      >
        {options.map((option, idx) => {
          const isSelected = currentSelected.includes(idx);
          const label = String.fromCharCode(65 + idx);

          return (
            <button
              key={idx}
              type="button"
              role={type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'}
              aria-checked={isSelected}
              onClick={() => onSelectOption(idx)}
              className={`group flex min-h-[52px] w-full max-w-full items-start gap-3.5 rounded-sm border px-4 py-3 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#1A2B4C]/60 bg-[#F4EFEA] text-[#1C1D21]'
                  : 'border-[#DCD6CD] bg-white text-[#1C1D21] hover:border-[#1A2B4C]/40 hover:bg-[#FBF9F5]'
              }`}
            >
              {/* Option Indicator */}
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border font-mono text-xs font-bold transition-colors ${
                  isSelected
                    ? 'border-[#1A2B4C] bg-[#1A2B4C] text-[#C88A2D]'
                    : 'border-[#DCD6CD] bg-[#FBF9F5] text-[#575A65] group-hover:border-[#1A2B4C]/40 group-hover:text-[#1C1D21]'
                }`}
              >
                {label}
              </span>

              {/* Option Content */}
              <div
                className={`min-w-0 flex-1 ${fontSizeClass} leading-relaxed break-words overflow-visible pt-0.5`}
              >
                <MathRenderer content={option} />
              </div>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
};

export default OptionList;
