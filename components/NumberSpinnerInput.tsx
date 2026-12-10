// components/NumberSpinnerInput.tsx
import React, { useCallback, useState, useEffect } from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumberSpinnerInputProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  allowDecimal?: boolean;
  unit?: string;
  ariaLabel?: string;
  className?: string;
}

const NumberSpinnerInput: React.FC<NumberSpinnerInputProps> = ({
  id,
  label,
  value,
  onChange,
  min = 0,
  max = Infinity,
  step = 1,
  allowDecimal = false,
  unit,
  ariaLabel,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState<string>(String(value));

  useEffect(() => {
    const parsed = parseFloat(displayValue);
    if (parsed !== value || Number.isNaN(parsed)) {
      setDisplayValue(String(value));
    }
  }, [value]);

  const clampAndRound = useCallback(
    (num: number) => {
      const clamped = Math.max(min, Math.min(max, num));
      return allowDecimal ? Number(clamped.toFixed(1)) : Math.round(clamped);
    },
    [min, max, allowDecimal],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value;
      // 仅允许数字和（当允许小数时）一个小数点
      const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
      if (!pattern.test(raw)) return;

      setDisplayValue(raw);
      const parsed = allowDecimal ? parseFloat(raw) : parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
        onChange(allowDecimal ? Number(parsed.toFixed(1)) : parsed);
      }
    },
    [allowDecimal, min, max, onChange],
  );

  const handleBlur = useCallback(() => {
    const parsed = allowDecimal ? parseFloat(displayValue) : parseInt(displayValue, 10);
    const nextValue = Number.isNaN(parsed) ? min : clampAndRound(parsed);
    if (nextValue !== value) {
      onChange(nextValue);
    }
    setDisplayValue(String(nextValue));
  }, [allowDecimal, displayValue, min, clampAndRound, value, onChange]);

  const handleIncrement = useCallback(() => {
    const next = clampAndRound(value + step);
    onChange(next);
    setDisplayValue(String(next));
  }, [value, step, clampAndRound, onChange]);

  const handleDecrement = useCallback(() => {
    const next = clampAndRound(value - step);
    onChange(next);
    setDisplayValue(String(next));
  }, [value, step, clampAndRound, onChange]);

  return (
    <div className={`flex flex-col ${className}`}>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-600 mb-1.5">
        {label}
      </label>
      <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500/30 focus-within:border-emerald-500 transition">
        <button
          type="button"
          onClick={handleDecrement}
          disabled={value <= min}
          className="px-3 py-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          aria-label={`Decrease ${label}`}
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="flex-1 flex items-center justify-center px-2">
          <input
            type="text"
            inputMode={allowDecimal ? 'decimal' : 'numeric'}
            id={id}
            className="w-full text-center py-2 text-slate-800 font-semibold text-base bg-transparent focus:outline-none"
            value={displayValue}
            onChange={handleInputChange}
            onBlur={handleBlur}
            required
            aria-label={ariaLabel || label}
          />
          {unit && <span className="text-xs text-slate-400 font-medium pr-1">{unit}</span>}
        </div>
        <button
          type="button"
          onClick={handleIncrement}
          disabled={value >= max}
          className="px-3 py-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition"
          aria-label={`Increase ${label}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default NumberSpinnerInput;
